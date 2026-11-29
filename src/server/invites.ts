import type { InviteStatus, Prisma, RevenueBand } from "@prisma/client"
import { addDays, startOfMonth } from "date-fns"
import { z } from "zod"
import { db } from "@/lib/db"
import { type ActionResult, zodFail } from "@/lib/validation"
import { accessLevel, anonymousSummary, isBlocked } from "@/server/candidate-access"
import { appUrl, sendEmail } from "@/server/mailer"
import { profileInclude, profileStatus } from "@/server/profile"
import { PAGE_SIZE } from "@/server/users-admin"

export const INVITE_TTL_DAYS = 14

// ─── Search ─────────────────────────────────────────────────

export type CandidateFilters = {
  q?: string
  industry?: string
  function?: string
  department?: string
  location?: string
  minExp?: string
  maxExp?: string
  revenue?: string
  page?: number
}

const REVENUE: RevenueBand[] = ["UNDER_10_CR", "CR_10_50", "CR_50_100", "CR_100_500", "CR_500_1000", "ABOVE_1000_CR"]
// Blocklists are matched in code (normalised names), so we over-fetch and filter before paging
const SEARCH_CAP = 500

export async function searchCandidates(employerUserId: string, f: CandidateFilters) {
  const employer = await db.employerProfile.findUnique({ where: { userId: employerUserId } })
  if (employer?.status !== "APPROVED") return { rows: [], total: 0, pages: 1 }
  const term = f.q?.trim()
  const minExp = Number(f.minExp)
  const maxExp = Number(f.maxExp)
  const revenueFrom = REVENUE.indexOf(f.revenue as RevenueBand)

  const where: Prisma.CandidateProfileWhereInput = {
    AND: [
      { visibility: { not: "HIDDEN" }, user: { isActive: true }, totalExperienceMonths: { not: null } },
      // Never search names or employer names, only what the anonymous summary shows
      term
        ? {
            OR: [
              { headline: { contains: term, mode: "insensitive" } },
              { summary: { contains: term, mode: "insensitive" } },
              { spanOfControl: { contains: term, mode: "insensitive" } },
              { experiences: { some: { designation: { contains: term, mode: "insensitive" } } } },
            ],
          }
        : {},
      f.industry ? { industryId: f.industry } : {},
      f.function ? { functionId: f.function } : {},
      f.department ? { departmentId: f.department } : {},
      f.location?.trim()
        ? { OR: [{ currentLocation: { contains: f.location.trim(), mode: "insensitive" } }, { preferredLocations: { has: f.location.trim() } }] }
        : {},
      f.minExp && Number.isFinite(minExp) ? { totalExperienceMonths: { gte: minExp * 12 } } : {},
      f.maxExp && Number.isFinite(maxExp) ? { totalExperienceMonths: { lte: maxExp * 12 + 11 } } : {},
      revenueFrom >= 0 ? { revenueBand: { in: REVENUE.slice(revenueFrom) } } : {},
    ],
  }
  const found = await db.candidateProfile.findMany({
    where,
    orderBy: [{ visibility: "asc" }, { updatedAt: "desc" }], // ACTIVE before OPEN
    take: SEARCH_CAP,
    include: profileInclude,
  })
  const visible = found.filter((c) => !isBlocked(employer.companyName, c.blockedCompanies))
  const page = Math.max(f.page ?? 1, 1)
  const slice = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const invites = await db.invite.findMany({
    where: { employerId: employer.id, candidateId: { in: slice.map((c) => c.id) }, status: { in: ["SENT", "ACCEPTED"] } },
    select: { candidateId: true, status: true },
  })
  const inviteOf = new Map(invites.map((i) => [i.candidateId, i.status]))
  return {
    rows: slice.map((c) => ({ summary: anonymousSummary(c), invite: inviteOf.get(c.id) ?? null })),
    total: visible.length,
    pages: Math.max(1, Math.ceil(visible.length / PAGE_SIZE)),
  }
}

// ─── Sending ────────────────────────────────────────────────

export const inviteSchema = z.object({
  candidateId: z.string().min(1),
  jobId: z.preprocess((v) => (v === "" ? undefined : v), z.string().optional()),
  message: z.string().trim().min(20, "Write at least 20 characters so the candidate knows why you’re reaching out").max(1000),
})

export async function inviteUsage(employerId: string) {
  const [employer, used] = await Promise.all([
    db.employerProfile.findUniqueOrThrow({ where: { id: employerId }, select: { monthlyInviteLimit: true } }),
    db.invite.count({ where: { employerId, sentAt: { gte: startOfMonth(new Date()) } } }),
  ])
  return { used, limit: employer.monthlyInviteLimit, remaining: Math.max(0, employer.monthlyInviteLimit - used) }
}

export async function sendInvite(employerUserId: string, input: unknown): Promise<ActionResult> {
  const parsed = inviteSchema.safeParse(input)
  if (!parsed.success) return zodFail(parsed.error)
  const { candidateId, jobId, message } = parsed.data
  const employer = await db.employerProfile.findUnique({ where: { userId: employerUserId } })
  if (employer?.status !== "APPROVED") return { ok: false, error: "Your company must be verified to send invitations" }

  const level = await accessLevel(employer.id, candidateId)
  if (level === "none") return { ok: false, error: "This candidate isn’t available" }
  if (level === "full") return { ok: false, error: "This candidate has already shared their profile with you" }
  if (await db.invite.count({ where: { employerId: employer.id, candidateId, status: "SENT", expiresAt: { gt: new Date() } } }))
    return { ok: false, error: "You already have a pending invitation with this candidate" }
  const usage = await inviteUsage(employer.id)
  if (usage.remaining <= 0) return { ok: false, error: `You’ve used all ${usage.limit} invitations for this month` }

  let jobTitle: string | null = null
  if (jobId) {
    const job = await db.job.findFirst({ where: { id: jobId, employerId: employer.id, status: "ACTIVE" }, select: { title: true } })
    if (!job) return { ok: false, error: "Choose one of your active jobs" }
    jobTitle = job.title
  }

  await db.invite.create({ data: { employerId: employer.id, candidateId, jobId: jobId ?? null, message, expiresAt: addDays(new Date(), INVITE_TTL_DAYS) } })
  const candidate = await db.candidateProfile.findUniqueOrThrow({ where: { id: candidateId }, select: { fullName: true, user: { select: { email: true } } } })
  await sendEmail({
    to: candidate.user.email,
    subject: `${employer.companyName} would like to see your profile`,
    heading: `${employer.companyName} is interested in you`,
    body: [
      jobTitle ? `They’d like to consider you for: ${jobTitle}.` : "They’d like to learn more about your experience.",
      `Their message: “${message}”`,
      `If you accept, they’ll see your full profile and resume. Your identity stays hidden if you decline. This invitation expires in ${INVITE_TTL_DAYS} days.`,
    ],
    cta: { label: "Review invitation", url: appUrl("/candidate/invitations") },
  })
  return { ok: true, message: "Invitation sent" }
}

// ─── Responding ─────────────────────────────────────────────

async function ownInvite(candidateUserId: string, inviteId: string) {
  return db.invite.findFirst({
    where: { id: inviteId, candidate: { userId: candidateUserId } },
    include: { employer: { include: { user: { select: { email: true } } } }, job: { select: { id: true, title: true, status: true, expiresAt: true } } },
  })
}

export async function respondToInvite(candidateUserId: string, inviteId: string, decision: "accept" | "decline", reason?: string): Promise<ActionResult> {
  const invite = await ownInvite(candidateUserId, inviteId)
  if (!invite) return { ok: false, error: "Invitation not found" }
  if (invite.status !== "SENT") return { ok: false, error: "This invitation has already been answered" }
  if (invite.expiresAt <= new Date()) {
    await db.invite.update({ where: { id: invite.id }, data: { status: "EXPIRED" } })
    return { ok: false, error: "This invitation has expired" }
  }

  if (decision === "decline") {
    await db.invite.update({ where: { id: invite.id }, data: { status: "DECLINED", respondedAt: new Date(), declineReason: reason?.trim().slice(0, 300) || null } })
    await sendEmail({
      to: invite.employer.user.email,
      subject: "A candidate declined your invitation",
      heading: "Invitation declined",
      body: ["The candidate chose not to share their profile at this time.", ...(reason?.trim() ? [`Their note: “${reason.trim().slice(0, 300)}”`] : [])],
      cta: { label: "Search candidates", url: appUrl("/employer/search") },
    })
    return { ok: true, message: "Invitation declined. The employer still doesn’t know who you are." }
  }

  const { complete, profile } = await profileStatus(candidateUserId)
  if (!complete) return { ok: false, error: "Complete your profile before accepting, so the employer sees all your details" }
  await db.$transaction(async (tx) => {
    await tx.invite.update({ where: { id: invite.id }, data: { status: "ACCEPTED", respondedAt: new Date() } })
    // An invitation to a specific live job also puts the candidate into that job's pipeline
    if (invite.job && invite.job.status === "ACTIVE" && invite.job.expiresAt && invite.job.expiresAt > new Date()) {
      const existing = await tx.application.findUnique({ where: { jobId_candidateId: { jobId: invite.job.id, candidateId: profile.id } } })
      if (!existing) await tx.application.create({ data: { jobId: invite.job.id, candidateId: profile.id, viaInviteId: invite.id } })
      else if (existing.status === "WITHDRAWN")
        await tx.application.update({ where: { id: existing.id }, data: { status: "APPLIED", viaInviteId: invite.id, appliedAt: new Date(), statusUpdatedAt: new Date() } })
    }
  })
  await sendEmail({
    to: invite.employer.user.email,
    subject: `${profile.fullName} accepted your invitation`,
    heading: "Invitation accepted",
    body: [`${profile.fullName} has shared their full profile and resume with you.`],
    cta: { label: "View profile", url: appUrl(`/employer/candidates/${profile.id}`) },
  })
  return { ok: true, message: `Your profile is now shared with ${invite.employer.companyName}` }
}

/** Takes back an accepted invitation. Applications to that employer are withdrawn too, so access really ends. */
export async function revokeInvite(candidateUserId: string, inviteId: string): Promise<ActionResult> {
  const invite = await ownInvite(candidateUserId, inviteId)
  if (!invite) return { ok: false, error: "Invitation not found" }
  if (invite.status !== "ACCEPTED") return { ok: false, error: "Only accepted invitations can be revoked" }
  await db.$transaction([
    db.invite.update({ where: { id: invite.id }, data: { status: "REVOKED", revokedAt: new Date() } }),
    db.application.updateMany({
      // Every status, including SELECTED/REJECTED: any live application would otherwise keep "full" access
      where: { candidateId: invite.candidateId, job: { employerId: invite.employerId }, status: { not: "WITHDRAWN" } },
      data: { status: "WITHDRAWN", statusUpdatedAt: new Date() },
    }),
  ])
  return { ok: true, message: `${invite.employer.companyName} can no longer see your profile` }
}

/** Employers can cancel invitations still awaiting a reply. */
export async function cancelInvite(employerUserId: string, inviteId: string): Promise<ActionResult> {
  const { count } = await db.invite.updateMany({
    where: { id: inviteId, status: "SENT", employer: { userId: employerUserId } },
    data: { status: "EXPIRED", respondedAt: new Date() },
  })
  return count ? { ok: true, message: "Invitation cancelled" } : { ok: false, error: "Only pending invitations can be cancelled" }
}

export async function expireInvites(now = new Date()) {
  const { count } = await db.invite.updateMany({ where: { status: "SENT", expiresAt: { lte: now } }, data: { status: "EXPIRED" } })
  return count
}

// ─── Lists ──────────────────────────────────────────────────

const STATUSES: InviteStatus[] = ["SENT", "ACCEPTED", "DECLINED", "EXPIRED", "REVOKED"]
const statusWhere = (s?: string) => (STATUSES.includes(s as InviteStatus) ? { status: s as InviteStatus } : {})

export async function listEmployerInvites(employerUserId: string, status?: string) {
  const rows = await db.invite.findMany({
    where: { employer: { userId: employerUserId }, ...statusWhere(status) },
    orderBy: { sentAt: "desc" },
    include: { job: { select: { id: true, title: true } }, candidate: { include: profileInclude } },
  })
  // Names are only revealed for accepted invitations
  return rows.map(({ candidate, ...r }) => ({
    ...r,
    candidateName: r.status === "ACCEPTED" ? candidate.fullName : null,
    summary: anonymousSummary(candidate),
  }))
}

export async function listCandidateInvites(candidateUserId: string, status?: string) {
  return db.invite.findMany({
    where: { candidate: { userId: candidateUserId }, ...statusWhere(status) },
    orderBy: { sentAt: "desc" },
    include: {
      job: { select: { id: true, title: true, location: true } },
      employer: { select: { companyName: true, website: true, companySize: true, industry: { select: { name: true } } } },
    },
  })
}

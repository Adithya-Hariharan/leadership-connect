import type { EmployerStatus, Prisma } from "@prisma/client"
import { db } from "@/lib/db"
import { type ActionResult, companyProfileSchema, zodFail } from "@/lib/validation"
import { audit } from "@/server/audit"
import { appUrl, sendEmail } from "@/server/mailer"
import { PAGE_SIZE } from "@/server/users-admin"

const STATUSES: EmployerStatus[] = ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"]

export async function listEmployers({ q, status, page = 1 }: { q?: string; status?: string; page?: number }) {
  const term = q?.trim()
  const where: Prisma.EmployerProfileWhereInput = {
    ...(STATUSES.includes(status as EmployerStatus) ? { status: status as EmployerStatus } : {}),
    ...(term
      ? {
          OR: [
            { companyName: { contains: term, mode: "insensitive" } },
            { gstOrCin: { contains: term, mode: "insensitive" } },
            { user: { email: { contains: term, mode: "insensitive" } } },
          ],
        }
      : {}),
  }
  const [rows, total] = await Promise.all([
    db.employerProfile.findMany({
      where,
      // Pending first so the review queue is always on top
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      skip: (Math.max(page, 1) - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { user: { select: { email: true, username: true } }, industry: { select: { name: true } } },
    }),
    db.employerProfile.count({ where }),
  ])
  return { rows, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) }
}

/** Verification hint: does the login email's domain match the company website? */
export function domainMatches(email: string, website: string | null) {
  if (!website) return null
  try {
    const site = new URL(website).hostname.replace(/^www\./, "")
    const mail = email.split("@")[1] ?? ""
    return mail === site || mail.endsWith("." + site) || site.endsWith("." + mail)
  } catch {
    return null
  }
}

const STATUS_EMAIL: Record<Exclude<EmployerStatus, "PENDING">, { subject: string; heading: string; body: string }> = {
  APPROVED: {
    subject: "Your company has been verified",
    heading: "You’re approved",
    body: "Your company is verified. You can now post jobs, search leadership talent and send invitations.",
  },
  REJECTED: {
    subject: "We couldn’t verify your company",
    heading: "Verification unsuccessful",
    body: "We couldn’t verify your company details. Please review them and resubmit from your company profile.",
  },
  SUSPENDED: {
    subject: "Your employer account has been suspended",
    heading: "Account suspended",
    body: "Your access to candidate search and job posting has been suspended. Contact the administrator for details.",
  },
}

export async function setEmployerStatus(actorId: string, employerId: string, status: EmployerStatus, note?: string): Promise<ActionResult> {
  if (!STATUSES.includes(status)) return { ok: false, error: "Unknown status" }
  if ((status === "REJECTED" || status === "SUSPENDED") && !note?.trim())
    return { ok: false, error: "Add a note explaining why", fieldErrors: { note: ["Required"] } }
  const employer = await db.employerProfile.findUnique({ where: { id: employerId }, include: { user: true } })
  if (!employer) return { ok: false, error: "Employer not found" }

  await db.employerProfile.update({
    where: { id: employerId },
    data: {
      status,
      statusNote: note?.trim() || null,
      approvedAt: status === "APPROVED" ? new Date() : employer.approvedAt,
    },
  })
  await audit(actorId, "EMPLOYER_STATUS_CHANGED", "EmployerProfile", employerId, { from: employer.status, to: status, note: note ?? null })
  if (status !== "PENDING") {
    const t = STATUS_EMAIL[status]
    await sendEmail({
      to: employer.user.email,
      subject: t.subject,
      heading: t.heading,
      body: note?.trim() ? [t.body, `Note from the administrator: ${note.trim()}`] : [t.body],
      cta: { label: "Open your workspace", url: appUrl("/employer") },
    })
  }
  return { ok: true, message: `${employer.companyName} is now ${status.toLowerCase()}` }
}

export async function setInviteLimit(actorId: string, employerId: string, limit: number): Promise<ActionResult> {
  if (!Number.isInteger(limit) || limit < 0 || limit > 10_000) return { ok: false, error: "Enter a whole number between 0 and 10,000" }
  await db.employerProfile.update({ where: { id: employerId }, data: { monthlyInviteLimit: limit } })
  await audit(actorId, "EMPLOYER_STATUS_CHANGED", "EmployerProfile", employerId, { monthlyInviteLimit: limit })
  return { ok: true, message: "Invite limit updated" }
}

/** Employer edits their own company. Changing the GSTIN/CIN, or resubmitting after rejection, re-queues verification. */
export async function updateCompanyProfile(userId: string, input: unknown): Promise<ActionResult> {
  const parsed = companyProfileSchema.safeParse(input)
  if (!parsed.success) return zodFail(parsed.error)
  const current = await db.employerProfile.findUnique({ where: { userId } })
  if (!current) return { ok: false, error: "Employer not found" }
  if (current.status === "SUSPENDED") return { ok: false, error: "Suspended accounts can’t be edited. Contact the administrator." }
  const v = parsed.data
  const requeue = current.status === "REJECTED" || v.gstOrCin !== current.gstOrCin
  await db.employerProfile.update({
    where: { userId },
    data: {
      companyName: v.companyName,
      contactName: v.contactName,
      contactPhone: v.contactPhone,
      website: v.website || null,
      gstOrCin: v.gstOrCin,
      industryId: v.industryId || null,
      companySize: v.companySize ?? null,
      ...(requeue ? { status: "PENDING", statusNote: null } : {}),
    },
  })
  return { ok: true, message: requeue ? "Saved and sent for verification" : "Company profile saved" }
}

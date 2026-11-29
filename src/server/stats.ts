import { Prisma } from "@prisma/client"
import { format, startOfWeek, subWeeks } from "date-fns"
import { db } from "@/lib/db"
import { publicCompany } from "@/server/jobs"

export const WEEKS = 8

/** Applications per week for the last 8 weeks, zero-filled, oldest first. */
async function weeklyApplications(where: Prisma.Sql) {
  const since = startOfWeek(subWeeks(new Date(), WEEKS - 1), { weekStartsOn: 1 })
  const rows = await db.$queryRaw<{ week: Date; n: bigint }[]>`
    SELECT date_trunc('week', a."appliedAt") AS week, count(*) AS n
    FROM "Application" a JOIN "Job" j ON j.id = a."jobId" JOIN "CandidateProfile" c ON c.id = a."candidateId"
    WHERE a."appliedAt" >= ${since} AND ${where}
    GROUP BY 1`
  const byWeek = new Map(rows.map((r) => [format(r.week, "yyyy-MM-dd"), Number(r.n)]))
  return Array.from({ length: WEEKS }, (_, i) => {
    const week = startOfWeek(subWeeks(new Date(), WEEKS - 1 - i), { weekStartsOn: 1 })
    return { label: format(week, "d MMM"), value: byWeek.get(format(week, "yyyy-MM-dd")) ?? 0 }
  })
}

export type FunnelStep = { label: string; value: number }

// ─── Admin ──────────────────────────────────────────────────

export async function adminStats() {
  const now = new Date()
  const [candidates, employers, pending, activeJobs, expiredJobs, apps, shortlisted, selected, invites, accepted, weekly] = await Promise.all([
    db.user.count({ where: { role: "CANDIDATE" } }),
    db.employerProfile.count({ where: { status: "APPROVED" } }),
    db.employerProfile.count({ where: { status: "PENDING" } }),
    db.job.count({ where: { status: "ACTIVE", expiresAt: { gt: now } } }),
    db.job.count({ where: { status: "EXPIRED" } }),
    db.application.count({ where: { status: { not: "WITHDRAWN" } } }),
    db.application.count({ where: { status: { in: ["SHORTLISTED", "SELECTED"] } } }),
    db.application.count({ where: { status: "SELECTED" } }),
    db.invite.count(),
    db.invite.count({ where: { status: { in: ["ACCEPTED", "REVOKED"] } } }),
    weeklyApplications(Prisma.sql`TRUE`),
  ])
  return {
    tiles: { candidates, employers, pending, activeJobs, expiredJobs, apps, invites },
    inviteFunnel: [{ label: "Invitations sent", value: invites }, { label: "Accepted", value: accepted }] as FunnelStep[],
    hiringFunnel: [{ label: "Applications", value: apps }, { label: "Shortlisted", value: shortlisted }, { label: "Selected", value: selected }] as FunnelStep[],
    weekly,
  }
}

/** Employer-wise activity, the spec's Level 4 admin report. */
export async function employerActivity(q?: string) {
  const employers = await db.employerProfile.findMany({
    where: { status: { in: ["APPROVED", "SUSPENDED"] }, ...(q?.trim() ? { companyName: { contains: q.trim(), mode: "insensitive" } } : {}) },
    orderBy: { companyName: "asc" },
    select: { id: true, companyName: true, status: true },
  })
  const ids = employers.map((e) => e.id)
  const [jobs, apps, invites] = await Promise.all([
    db.job.groupBy({ by: ["employerId", "status"], where: { employerId: { in: ids }, status: { not: "DELETED" } }, _count: true, _max: { publishedAt: true } }),
    db.$queryRaw<{ employerId: string; status: string; n: bigint }[]>`
      SELECT j."employerId", a.status, count(*) AS n FROM "Application" a JOIN "Job" j ON j.id = a."jobId"
      WHERE j."employerId" = ANY(${ids}) GROUP BY 1, 2`,
    db.invite.groupBy({ by: ["employerId", "status"], where: { employerId: { in: ids } }, _count: true }),
  ])
  return employers.map((e) => {
    const j = jobs.filter((x) => x.employerId === e.id)
    const a = apps.filter((x) => x.employerId === e.id)
    const i = invites.filter((x) => x.employerId === e.id)
    const sumA = (s: string[]) => a.filter((x) => s.includes(x.status)).reduce((t, x) => t + Number(x.n), 0)
    const sumI = (s: string[]) => i.filter((x) => s.includes(x.status)).reduce((t, x) => t + x._count, 0)
    const lastPosted = j.map((x) => x._max.publishedAt).filter(Boolean).sort().at(-1) ?? null
    return {
      ...e,
      jobsPosted: j.filter((x) => x.status !== "DRAFT").reduce((t, x) => t + x._count, 0),
      activeJobs: j.find((x) => x.status === "ACTIVE")?._count ?? 0,
      lastPosted,
      applicants: sumA(["APPLIED", "SHORTLISTED", "REJECTED", "SELECTED"]),
      invitesSent: sumI(["SENT", "ACCEPTED", "DECLINED", "EXPIRED", "REVOKED"]),
      invitesAccepted: sumI(["ACCEPTED", "REVOKED"]),
      shortlisted: sumA(["SHORTLISTED", "SELECTED"]),
      selected: sumA(["SELECTED"]),
      rejected: sumA(["REJECTED"]),
    }
  })
}

// ─── Employer ───────────────────────────────────────────────

export async function employerStats(employerId: string) {
  const jobs = await db.job.findMany({
    where: { employerId, status: { not: "DELETED" } },
    orderBy: [{ status: "asc" }, { publishedAt: "desc" }],
    select: { id: true, title: true, status: true, publishedAt: true, expiresAt: true },
  })
  const [byJob, invites, weekly] = await Promise.all([
    db.application.groupBy({ by: ["jobId", "status"], where: { job: { employerId } }, _count: true }),
    db.invite.groupBy({ by: ["status"], where: { employerId }, _count: true }),
    weeklyApplications(Prisma.sql`j."employerId" = ${employerId}`),
  ])
  const count = (jobId: string | null, statuses: string[]) =>
    byJob.filter((x) => (jobId === null || x.jobId === jobId) && statuses.includes(x.status)).reduce((t, x) => t + x._count, 0)
  const inv = (s: string[]) => invites.filter((x) => s.includes(x.status)).reduce((t, x) => t + x._count, 0)
  const live = ["APPLIED", "SHORTLISTED", "REJECTED", "SELECTED"]
  return {
    tiles: {
      jobsPosted: jobs.filter((j) => j.status !== "DRAFT").length,
      activeJobs: jobs.filter((j) => j.status === "ACTIVE").length,
      applicants: count(null, live),
      newApplicants: count(null, ["APPLIED"]),
    },
    inviteFunnel: [
      { label: "Invitations sent", value: inv(["SENT", "ACCEPTED", "DECLINED", "EXPIRED", "REVOKED"]) },
      { label: "Accepted", value: inv(["ACCEPTED", "REVOKED"]) },
      { label: "Shortlisted", value: count(null, ["SHORTLISTED", "SELECTED"]) },
      { label: "Selected", value: count(null, ["SELECTED"]) },
    ] as FunnelStep[],
    jobs: jobs.map((j) => ({
      ...j,
      applicants: count(j.id, live),
      shortlisted: count(j.id, ["SHORTLISTED", "SELECTED"]),
      selected: count(j.id, ["SELECTED"]),
      rejected: count(j.id, ["REJECTED"]),
    })),
    weekly,
  }
}

// ─── Candidate ──────────────────────────────────────────────

export async function candidateStats(candidateId: string) {
  const [apps, invites, weekly] = await Promise.all([
    db.application.findMany({
      where: { candidateId },
      orderBy: { appliedAt: "desc" },
      select: {
        status: true, appliedAt: true,
        job: { select: { isConfidential: true, employer: { select: { id: true, companyName: true, companySize: true, industry: { select: { name: true } } } } } },
      },
    }),
    db.invite.findMany({ where: { candidateId }, select: { status: true, employerId: true, employer: { select: { companyName: true } } } }),
    weeklyApplications(Prisma.sql`a."candidateId" = ${candidateId}`),
  ])
  const by = (s: string) => apps.filter((a) => a.status === s).length

  // Employer-wise: confidential postings stay grouped under their anonymous label
  const groups = new Map<string, { company: string; applications: number; shortlisted: number; selected: number; rejected: number; invites: number; accepted: number }>()
  const row = (key: string, company: string) => {
    if (!groups.has(key)) groups.set(key, { company, applications: 0, shortlisted: 0, selected: 0, rejected: 0, invites: 0, accepted: 0 })
    return groups.get(key)!
  }
  for (const a of apps) {
    const shown = publicCompany(a.job)
    const r = row(shown.confidential ? `conf:${shown.name}` : a.job.employer.id, shown.name)
    if (a.status === "WITHDRAWN") continue
    r.applications++
    if (a.status === "SHORTLISTED" || a.status === "SELECTED") r.shortlisted++
    if (a.status === "SELECTED") r.selected++
    if (a.status === "REJECTED") r.rejected++
  }
  for (const i of invites) {
    const r = row(i.employerId, i.employer.companyName)
    r.invites++
    if (i.status === "ACCEPTED") r.accepted++
  }
  return {
    tiles: {
      applied: apps.filter((a) => a.status !== "WITHDRAWN").length,
      shortlisted: by("SHORTLISTED"),
      selected: by("SELECTED"),
      rejected: by("REJECTED"),
      invitesReceived: invites.length,
      invitesPending: invites.filter((i) => i.status === "SENT").length,
    },
    employers: [...groups.values()].sort((a, b) => b.applications + b.invites - (a.applications + a.invites)),
    weekly,
  }
}

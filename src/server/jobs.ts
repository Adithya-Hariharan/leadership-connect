import type { JobStatus, Prisma } from "@prisma/client"
import { addDays } from "date-fns"
import { db } from "@/lib/db"
import { JOB_VALIDITY_DAYS, jobSchema } from "@/lib/job-schema"
import { type ActionResult, zodFail } from "@/lib/validation"
import { audit } from "@/server/audit"
import { PAGE_SIZE } from "@/server/users-admin"

export const jobInclude = {
  employer: { select: { id: true, companyName: true, companySize: true, website: true, industry: { select: { name: true } } } },
  industry: { select: { name: true } },
  function: { select: { name: true } },
  department: { select: { name: true } },
  _count: { select: { applications: true } },
} satisfies Prisma.JobInclude
export type JobWithRefs = Prisma.JobGetPayload<{ include: typeof jobInclude }>

/** A job candidates can see right now. Checked at read time too, so a late cron run never shows stale jobs. */
export const liveJobWhere = (): Prisma.JobWhereInput => ({ status: "ACTIVE", expiresAt: { gt: new Date() }, employer: { status: "APPROVED" } })

async function mastersValid(v: { industryId?: string; functionId?: string; departmentId?: string }) {
  const checks = await Promise.all([
    v.industryId ? db.industry.count({ where: { id: v.industryId } }) : 1,
    v.functionId ? db.jobFunction.count({ where: { id: v.functionId } }) : 1,
    v.departmentId ? db.department.count({ where: { id: v.departmentId } }) : 1,
  ])
  return checks.every(Boolean)
}

async function questionnaireUsable(employerUserId: string, id?: string) {
  if (!id) return true
  return (await db.questionnaire.count({ where: { id, OR: [{ ownerId: employerUserId }, { isGlobal: true }] } })) > 0
}

function toData(v: ReturnType<typeof jobSchema.parse>) {
  return {
    title: v.title,
    description: v.description,
    location: v.location,
    minExperienceYears: v.minExperienceYears ?? null,
    maxExperienceYears: v.maxExperienceYears ?? null,
    ctcMinLakhs: v.ctcMinLakhs ?? null,
    ctcMaxLakhs: v.ctcMaxLakhs ?? null,
    industryId: v.industryId ?? null,
    functionId: v.functionId ?? null,
    departmentId: v.departmentId ?? null,
    isConfidential: v.isConfidential,
    questionnaireId: v.questionnaireId ?? null,
  }
}

const liveWindow = () => ({ status: "ACTIVE" as const, publishedAt: new Date(), expiresAt: addDays(new Date(), JOB_VALIDITY_DAYS) })

async function employerFor(userId: string) {
  return db.employerProfile.findUnique({ where: { userId } })
}

/** Create (no id) or update a job. `publish` makes it ACTIVE for 30 days; otherwise it stays/becomes a draft. */
export async function saveJob(userId: string, input: unknown, { id, publish }: { id?: string; publish: boolean }): Promise<ActionResult<{ jobId: string }>> {
  const employer = await employerFor(userId)
  if (employer?.status !== "APPROVED") return { ok: false, error: "Your company must be verified before posting jobs" }
  const parsed = jobSchema.safeParse(input)
  if (!parsed.success) return zodFail(parsed.error)
  if (!(await mastersValid(parsed.data))) return { ok: false, error: "Choose industry, function and department from the list" }
  if (!(await questionnaireUsable(userId, parsed.data.questionnaireId))) return { ok: false, error: "Choose one of your questionnaires" }
  const data = toData(parsed.data)

  if (!id) {
    const job = await db.job.create({ data: { ...data, employerId: employer.id, ...(publish ? liveWindow() : { status: "DRAFT" }) } })
    return { ok: true, message: publish ? "Job published for 30 days" : "Draft saved", data: { jobId: job.id } }
  }
  const job = await db.job.findFirst({ where: { id, employerId: employer.id, status: { not: "DELETED" } } })
  if (!job) return { ok: false, error: "Job not found" }
  // Editing keeps an active job live on its existing schedule; publishing a draft starts the 30-day window
  const statusData = publish && job.status !== "ACTIVE" ? liveWindow() : {}
  await db.job.update({ where: { id }, data: { ...data, ...statusData } })
  return { ok: true, message: publish && job.status !== "ACTIVE" ? "Job published for 30 days" : "Job saved", data: { jobId: id } }
}

type EmployerJobAction = "close" | "renew" | "delete"

export async function employerJobAction(userId: string, id: string, action: EmployerJobAction): Promise<ActionResult> {
  const employer = await employerFor(userId)
  if (!employer) return { ok: false, error: "Not found" }
  const job = await db.job.findFirst({ where: { id, employerId: employer.id, status: { not: "DELETED" } } })
  if (!job) return { ok: false, error: "Job not found" }
  if (action === "renew") {
    if (employer.status !== "APPROVED") return { ok: false, error: "Your company must be verified" }
    if (job.status !== "ACTIVE" && job.status !== "EXPIRED") return { ok: false, error: "Only active or expired jobs can be renewed" }
    await db.job.update({ where: { id }, data: { status: "ACTIVE", expiresAt: addDays(new Date(), JOB_VALIDITY_DAYS) } })
    return { ok: true, message: "Renewed for 30 days from today" }
  }
  if (action === "close") {
    await db.job.update({ where: { id }, data: { status: "CLOSED" } })
    return { ok: true, message: "Job closed to new applications" }
  }
  await db.job.update({ where: { id }, data: { status: "DELETED" } })
  return { ok: true, message: "Job deleted" }
}

export async function listEmployerJobs(userId: string, status?: string) {
  const employer = await employerFor(userId)
  if (!employer) return []
  const statuses: JobStatus[] = ["ACTIVE", "DRAFT", "EXPIRED", "CLOSED"]
  return db.job.findMany({
    where: { employerId: employer.id, status: statuses.includes(status as JobStatus) ? (status as JobStatus) : { not: "DELETED" } },
    orderBy: { updatedAt: "desc" },
    include: jobInclude,
  })
}

export async function getEmployerJob(userId: string, id: string) {
  const employer = await employerFor(userId)
  if (!employer) return null
  return db.job.findFirst({ where: { id, employerId: employer.id, status: { not: "DELETED" } }, include: jobInclude })
}

export type JobFilters = { q?: string; industry?: string; function?: string; department?: string; location?: string; exp?: string; page?: number }

export async function searchJobs(f: JobFilters) {
  const term = f.q?.trim()
  const exp = Number(f.exp)
  const where: Prisma.JobWhereInput = {
    AND: [
      liveJobWhere(),
      term ? { OR: [{ title: { contains: term, mode: "insensitive" } }, { description: { contains: term, mode: "insensitive" } }] } : {},
      f.industry ? { industryId: f.industry } : {},
      f.function ? { functionId: f.function } : {},
      f.department ? { departmentId: f.department } : {},
      f.location?.trim() ? { location: { contains: f.location.trim(), mode: "insensitive" } } : {},
      // Jobs whose experience range includes the candidate's years
      Number.isFinite(exp) && f.exp
        ? { AND: [{ OR: [{ minExperienceYears: null }, { minExperienceYears: { lte: exp } }] }, { OR: [{ maxExperienceYears: null }, { maxExperienceYears: { gte: exp } }] }] }
        : {},
    ],
  }
  const page = Math.max(f.page ?? 1, 1)
  const [rows, total] = await Promise.all([
    db.job.findMany({ where, orderBy: { publishedAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, include: jobInclude }),
    db.job.count({ where }),
  ])
  return { rows, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) }
}

export async function getLiveJob(id: string) {
  return db.job.findFirst({ where: { id, ...liveJobWhere() }, include: { ...jobInclude, questionnaire: { include: { questions: { orderBy: { order: "asc" } } } } } })
}

/** What candidates see as the hiring company; confidential jobs only reveal industry and size. */
export function publicCompany(job: {
  isConfidential: boolean
  employer: Pick<JobWithRefs["employer"], "companyName" | "companySize" | "industry">
}) {
  if (!job.isConfidential) return { name: job.employer.companyName, confidential: false }
  const size = job.employer.companySize
  const parts = [size && { STARTUP: "Startup", SMALL: "Small", MID: "Mid-size", LARGE: "Large", ENTERPRISE: "Enterprise" }[size], job.employer.industry?.name, "company"].filter(Boolean)
  return { name: `Confidential · ${parts.join(" ")}`, confidential: true }
}

// ─── Admin ──────────────────────────────────────────────────

export async function listAllJobs({ q, status, page = 1 }: { q?: string; status?: string; page?: number }) {
  const term = q?.trim()
  const statuses: JobStatus[] = ["ACTIVE", "DRAFT", "EXPIRED", "CLOSED", "DELETED"]
  const where: Prisma.JobWhereInput = {
    ...(statuses.includes(status as JobStatus) ? { status: status as JobStatus } : {}),
    ...(term ? { OR: [{ title: { contains: term, mode: "insensitive" } }, { employer: { companyName: { contains: term, mode: "insensitive" } } }] } : {}),
  }
  const [rows, total] = await Promise.all([
    db.job.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (Math.max(page, 1) - 1) * PAGE_SIZE, take: PAGE_SIZE, include: jobInclude }),
    db.job.count({ where }),
  ])
  return { rows, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) }
}

export async function adminJobAction(actorId: string, id: string, action: "reactivate" | "close" | "delete"): Promise<ActionResult> {
  const job = await db.job.findUnique({ where: { id } })
  if (!job) return { ok: false, error: "Job not found" }
  if (action === "reactivate") {
    if (job.status !== "EXPIRED" && job.status !== "CLOSED") return { ok: false, error: "Only expired or closed jobs can be reactivated" }
    await db.job.update({ where: { id }, data: { status: "ACTIVE", publishedAt: job.publishedAt ?? new Date(), expiresAt: addDays(new Date(), JOB_VALIDITY_DAYS) } })
  } else {
    await db.job.update({ where: { id }, data: { status: action === "close" ? "CLOSED" : "DELETED" } })
  }
  await audit(actorId, "JOB_ADMIN_CHANGE", "Job", id, { action, from: job.status })
  return { ok: true, message: action === "reactivate" ? "Reactivated for 30 days" : action === "close" ? "Job closed" : "Job deleted" }
}

export async function adminEditJob(actorId: string, id: string, input: unknown): Promise<ActionResult> {
  const job = await db.job.findUnique({ where: { id } })
  if (!job) return { ok: false, error: "Job not found" }
  const parsed = jobSchema.safeParse(input)
  if (!parsed.success) return zodFail(parsed.error)
  if (!(await mastersValid(parsed.data))) return { ok: false, error: "Choose industry, function and department from the list" }
  await db.job.update({ where: { id }, data: toData(parsed.data) })
  await audit(actorId, "JOB_ADMIN_CHANGE", "Job", id, { action: "edit" })
  return { ok: true, message: "Job updated" }
}

/** Run daily by Vercel Cron. */
export async function expireJobs(now = new Date()) {
  const { count } = await db.job.updateMany({ where: { status: "ACTIVE", expiresAt: { lte: now } }, data: { status: "EXPIRED" } })
  return count
}

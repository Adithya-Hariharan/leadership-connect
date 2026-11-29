import { type ApplicationStatus, Prisma } from "@prisma/client"
import { db } from "@/lib/db"
import { APPLICATION_STATUS_LABELS } from "@/lib/labels"
import type { ActionResult } from "@/lib/validation"
import { appUrl, sendEmail } from "@/server/mailer"
import { getLiveJob, publicCompany } from "@/server/jobs"
import { profileStatus } from "@/server/profile"

export type Answer = { questionId: string; question: string; answer: string }

type Q = { id: string; text: string; type: "TEXT" | "YES_NO" | "SINGLE_CHOICE"; options: string[]; required: boolean }

/** Validates answers against the job's questionnaire and snapshots the question text. */
export function checkAnswers(questions: Q[], raw: unknown): { answers: Answer[] } | { errors: Record<string, string[]> } {
  const given = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>
  const errors: Record<string, string[]> = {}
  const answers: Answer[] = []
  for (const q of questions) {
    const value = typeof given[q.id] === "string" ? (given[q.id] as string).trim() : ""
    if (!value) {
      if (q.required) errors[q.id] = ["This question is required"]
      continue
    }
    if (q.type === "YES_NO" && !["Yes", "No"].includes(value)) errors[q.id] = ["Answer Yes or No"]
    else if (q.type === "SINGLE_CHOICE" && !q.options.includes(value)) errors[q.id] = ["Choose one of the options"]
    else if (value.length > 1000) errors[q.id] = ["Keep it under 1,000 characters"]
    else answers.push({ questionId: q.id, question: q.text, answer: value })
  }
  return Object.keys(errors).length ? { errors } : { answers }
}

export async function applyToJob(userId: string, jobId: string, rawAnswers: unknown): Promise<ActionResult> {
  const job = await getLiveJob(jobId)
  if (!job) return { ok: false, error: "This job is no longer accepting applications" }
  const { profile, complete, missing } = await profileStatus(userId)
  if (!complete) return { ok: false, error: `Complete your profile first: ${missing.map((m) => m.label.toLowerCase()).join(", ")}` }

  const existing = await db.application.findUnique({ where: { jobId_candidateId: { jobId, candidateId: profile.id } } })
  if (existing && existing.status !== "WITHDRAWN") return { ok: false, error: "You’ve already applied to this job" }

  const checked = checkAnswers((job.questionnaire?.questions ?? []) as Q[], rawAnswers)
  if ("errors" in checked) return { ok: false, error: "Answer the screening questions", fieldErrors: checked.errors }
  const answers = checked.answers as unknown as Prisma.InputJsonValue

  try {
    if (existing) {
      // Re-applying after withdrawing starts a fresh application
      await db.application.update({ where: { id: existing.id }, data: { status: "APPLIED", answers, appliedAt: new Date(), statusUpdatedAt: new Date(), viewedAt: null } })
    } else {
      await db.application.create({ data: { jobId, candidateId: profile.id, answers } })
    }
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { ok: false, error: "You’ve already applied to this job" }
    throw e
  }

  const employerUser = await db.user.findFirst({ where: { employer: { id: job.employerId } }, select: { email: true } })
  if (employerUser) {
    await sendEmail({
      to: employerUser.email,
      subject: `New applicant for ${job.title}`,
      heading: "You have a new applicant",
      body: [`A candidate with ${profile.totalExperienceMonths ? Math.floor(profile.totalExperienceMonths / 12) + " years of" : ""} experience applied to ${job.title}. Their full profile is now visible to you.`],
      cta: { label: "Review applicants", url: appUrl(`/employer/jobs/${job.id}`) },
    })
  }
  return { ok: true, message: "Application sent" }
}

export async function withdrawApplication(userId: string, applicationId: string): Promise<ActionResult> {
  const app = await db.application.findFirst({ where: { id: applicationId, candidate: { userId } } })
  if (!app) return { ok: false, error: "Application not found" }
  if (app.status === "SELECTED" || app.status === "REJECTED" || app.status === "WITHDRAWN")
    return { ok: false, error: "This application can no longer be withdrawn" }
  await db.application.update({ where: { id: app.id }, data: { status: "WITHDRAWN", statusUpdatedAt: new Date() } })
  return { ok: true, message: "Application withdrawn. The employer can no longer see your full profile through it." }
}

export async function listCandidateApplications(userId: string, status?: string) {
  const statuses: ApplicationStatus[] = ["APPLIED", "SHORTLISTED", "REJECTED", "SELECTED", "WITHDRAWN"]
  const rows = await db.application.findMany({
    where: { candidate: { userId }, ...(statuses.includes(status as ApplicationStatus) ? { status: status as ApplicationStatus } : {}) },
    orderBy: { appliedAt: "desc" },
    include: {
      job: {
        select: {
          id: true, title: true, location: true, status: true, expiresAt: true, isConfidential: true,
          employer: { select: { id: true, companyName: true, companySize: true, website: true, industry: { select: { name: true } } } },
        },
      },
    },
  })
  return rows.map((r) => ({ ...r, company: publicCompany(r.job) }))
}

/** Only for the job's own employer. */
export async function listJobApplicants(employerUserId: string, jobId: string, status?: string) {
  const job = await db.job.findFirst({ where: { id: jobId, employer: { userId: employerUserId } }, select: { id: true } })
  if (!job) return null
  const statuses: ApplicationStatus[] = ["APPLIED", "SHORTLISTED", "REJECTED", "SELECTED", "WITHDRAWN"]
  const [rows, counts] = await Promise.all([
    db.application.findMany({
      where: { jobId, ...(statuses.includes(status as ApplicationStatus) ? { status: status as ApplicationStatus } : { status: { not: "WITHDRAWN" } }) },
      orderBy: { appliedAt: "desc" },
      include: { candidate: { select: { id: true, fullName: true, headline: true, totalExperienceMonths: true, currentLocation: true, noticePeriodDays: true } } },
    }),
    db.application.groupBy({ by: ["status"], where: { jobId }, _count: true }),
  ])
  return { rows, counts: Object.fromEntries(counts.map((c) => [c.status, c._count])) as Partial<Record<ApplicationStatus, number>> }
}

const PIPELINE: ApplicationStatus[] = ["APPLIED", "SHORTLISTED", "REJECTED", "SELECTED"]

const STATUS_EMAIL: Partial<Record<ApplicationStatus, (title: string, company: string) => { subject: string; body: string }>> = {
  SHORTLISTED: (t, c) => ({ subject: `You’ve been shortlisted: ${t}`, body: `${c} has shortlisted you for ${t}. They may contact you soon.` }),
  SELECTED: (t, c) => ({ subject: `Congratulations, you’ve been selected: ${t}`, body: `${c} has selected you for ${t}. They will be in touch with next steps.` }),
  REJECTED: (t, c) => ({ subject: `Update on your application: ${t}`, body: `${c} has decided not to move forward with your application for ${t}. Thank you for your interest.` }),
}

export async function setApplicationStatus(employerUserId: string, applicationId: string, status: ApplicationStatus): Promise<ActionResult> {
  if (!PIPELINE.includes(status)) return { ok: false, error: "Invalid status" }
  const app = await db.application.findFirst({
    where: { id: applicationId, job: { employer: { userId: employerUserId } } },
    include: { job: { include: { employer: { include: { industry: true } } } }, candidate: { include: { user: { select: { email: true } } } } },
  })
  if (!app) return { ok: false, error: "Application not found" }
  if (app.status === "WITHDRAWN") return { ok: false, error: "The candidate withdrew this application" }
  if (app.status === status) return { ok: true }
  await db.application.update({ where: { id: app.id }, data: { status, statusUpdatedAt: new Date() } })
  const template = STATUS_EMAIL[status]
  if (template) {
    const t = template(app.job.title, publicCompany(app.job).name)
    await sendEmail({ to: app.candidate.user.email, subject: t.subject, heading: t.subject, body: [t.body], cta: { label: "View your applications", url: appUrl("/candidate/applications") } })
  }
  return { ok: true, message: `Marked as ${APPLICATION_STATUS_LABELS[status].toLowerCase()}` }
}

export async function markViewed(employerUserId: string, jobId: string, candidateId: string) {
  await db.application.updateMany({
    where: { jobId, candidateId, viewedAt: null, job: { employer: { userId: employerUserId } } },
    data: { viewedAt: new Date() },
  })
}

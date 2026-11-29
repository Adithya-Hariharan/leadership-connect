import type { Job } from "@prisma/client"
import type { JobFormValues } from "@/components/job-form"
import { db } from "@/lib/db"
import { masterOptions } from "@/server/masters"

/** Dropdown options for the job form, including questionnaires the employer may attach. */
export async function jobFormOptions(ownerUserId?: string) {
  const [masters, questionnaires] = await Promise.all([
    masterOptions(),
    db.questionnaire.findMany({
      where: ownerUserId ? { OR: [{ ownerId: ownerUserId }, { isGlobal: true }] } : {},
      orderBy: { title: "asc" },
      select: { id: true, title: true, isGlobal: true },
    }),
  ])
  return { ...masters, questionnaires: questionnaires.map((q) => ({ value: q.id, label: q.isGlobal ? `${q.title} (standard)` : q.title })) }
}

const s = (v: unknown) => (v == null ? "" : String(v))

export function jobToForm(job: Job): JobFormValues {
  return {
    title: job.title,
    description: job.description,
    location: job.location,
    minExperienceYears: s(job.minExperienceYears),
    maxExperienceYears: s(job.maxExperienceYears),
    ctcMinLakhs: s(job.ctcMinLakhs),
    ctcMaxLakhs: s(job.ctcMaxLakhs),
    industryId: s(job.industryId),
    functionId: s(job.functionId),
    departmentId: s(job.departmentId),
    isConfidential: job.isConfidential,
    questionnaireId: s(job.questionnaireId),
  }
}

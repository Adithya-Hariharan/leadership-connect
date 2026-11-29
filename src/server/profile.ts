import { Prisma } from "@prisma/client"
import { db } from "@/lib/db"
import { completeness } from "@/lib/profile-fields"
import {
  careerSchema,
  educationSchema,
  experienceSchema,
  personalSchema,
  privacySchema,
} from "@/lib/profile-schemas"
import { type ActionResult, zodFail } from "@/lib/validation"
import { getResumeFormat } from "@/server/resume-format"
import { deleteResume, putResume } from "@/server/storage"

export const profileInclude = {
  industry: true,
  function: true,
  department: true,
  educations: { orderBy: { passingYear: "desc" } },
  experiences: { orderBy: [{ isCurrent: "desc" }, { startDate: "desc" }], include: { companyIndustry: true } },
  _count: { select: { educations: true, experiences: true } },
} satisfies Prisma.CandidateProfileInclude

export type FullProfile = Prisma.CandidateProfileGetPayload<{ include: typeof profileInclude }>

export async function getProfile(userId: string) {
  return db.candidateProfile.findUniqueOrThrow({ where: { userId }, include: profileInclude })
}

export async function profileStatus(userId: string) {
  const [profile, format] = await Promise.all([getProfile(userId), getResumeFormat()])
  return { profile, format, ...completeness(profile, format.required) }
}

const ok = (message: string): ActionResult => ({ ok: true, message })

async function candidateId(userId: string) {
  return (await db.candidateProfile.findUniqueOrThrow({ where: { userId }, select: { id: true } })).id
}

export async function updatePersonal(userId: string, input: unknown): Promise<ActionResult> {
  const parsed = personalSchema.safeParse(input)
  if (!parsed.success) return zodFail(parsed.error)
  const v = parsed.data
  await db.candidateProfile.update({
    where: { userId },
    data: {
      fullName: v.fullName,
      phone: v.phone ?? null,
      dateOfBirth: v.dateOfBirth ? new Date(v.dateOfBirth) : null,
      headline: v.headline ?? null,
      summary: v.summary ?? null,
      currentLocation: v.currentLocation ?? null,
      preferredLocations: v.preferredLocations,
      languages: v.languages,
    },
  })
  return ok("Personal details saved")
}

async function masterExists(model: "industry" | "jobFunction" | "department", id?: string) {
  if (!id) return true
  // @ts-expect-error -- the three master delegates share findFirst
  return !!(await db[model].findFirst({ where: { id, isActive: true }, select: { id: true } }))
}

export async function updateCareer(userId: string, input: unknown): Promise<ActionResult> {
  const parsed = careerSchema.safeParse(input)
  if (!parsed.success) return zodFail(parsed.error)
  const v = parsed.data
  const [i, f, d] = await Promise.all([
    masterExists("industry", v.industryId),
    masterExists("jobFunction", v.functionId),
    masterExists("department", v.departmentId),
  ])
  if (!i || !f || !d) return { ok: false, error: "Choose industry, function and department from the list" }
  const hasExp = v.experienceYears !== undefined || v.experienceMonths !== undefined
  await db.candidateProfile.update({
    where: { userId },
    data: {
      totalExperienceMonths: hasExp ? (v.experienceYears ?? 0) * 12 + (v.experienceMonths ?? 0) : null,
      currentCtcLakhs: v.currentCtcLakhs ?? null,
      expectedCtcLakhs: v.expectedCtcLakhs ?? null,
      noticePeriodDays: v.noticePeriodDays ?? null,
      teamDirect: v.teamDirect ?? null,
      teamIndirect: v.teamIndirect ?? null,
      revenueBand: v.revenueBand ?? null,
      spanOfControl: v.spanOfControl ?? null,
      industryId: v.industryId ?? null,
      functionId: v.functionId ?? null,
      departmentId: v.departmentId ?? null,
    },
  })
  return ok("Leadership details saved")
}

export async function saveEducation(userId: string, input: unknown): Promise<ActionResult> {
  const parsed = educationSchema.safeParse(input)
  if (!parsed.success) return zodFail(parsed.error)
  const { id, ...v } = parsed.data
  const cid = await candidateId(userId)
  const data = { qualification: v.qualification, specialization: v.specialization ?? null, university: v.university, passingYear: v.passingYear }
  if (id) {
    // Scoping by candidateId stops anyone editing another person's rows
    const { count } = await db.education.updateMany({ where: { id, candidateId: cid }, data })
    if (!count) return { ok: false, error: "Not found" }
  } else {
    if ((await db.education.count({ where: { candidateId: cid } })) >= 10) return { ok: false, error: "You can add up to 10 qualifications" }
    await db.education.create({ data: { ...data, candidateId: cid } })
  }
  return ok("Education saved")
}

export async function deleteEducation(userId: string, id: string): Promise<ActionResult> {
  const { count } = await db.education.deleteMany({ where: { id, candidateId: await candidateId(userId) } })
  return count ? ok("Removed") : { ok: false, error: "Not found" }
}

const monthStart = (m: string) => new Date(`${m}-01T00:00:00Z`)

export async function saveExperience(userId: string, input: unknown): Promise<ActionResult> {
  const parsed = experienceSchema.safeParse(input)
  if (!parsed.success) return zodFail(parsed.error)
  const { id, ...v } = parsed.data
  const cid = await candidateId(userId)
  if (v.companyIndustryId && !(await masterExists("industry", v.companyIndustryId))) return { ok: false, error: "Choose an industry from the list" }
  const data = {
    company: v.company,
    designation: v.designation,
    companyIndustryId: v.companyIndustryId ?? null,
    companySize: v.companySize ?? null,
    startDate: monthStart(v.startMonth),
    endDate: v.isCurrent || !v.endMonth ? null : monthStart(v.endMonth),
    isCurrent: v.isCurrent,
  }
  if (id) {
    const { count } = await db.experience.updateMany({ where: { id, candidateId: cid }, data })
    if (!count) return { ok: false, error: "Not found" }
  } else {
    if ((await db.experience.count({ where: { candidateId: cid } })) >= 25) return { ok: false, error: "You can add up to 25 roles" }
    await db.experience.create({ data: { ...data, candidateId: cid } })
  }
  return ok("Experience saved")
}

export async function deleteExperience(userId: string, id: string): Promise<ActionResult> {
  const { count } = await db.experience.deleteMany({ where: { id, candidateId: await candidateId(userId) } })
  return count ? ok("Removed") : { ok: false, error: "Not found" }
}

export async function updatePrivacy(userId: string, input: unknown): Promise<ActionResult> {
  const parsed = privacySchema.safeParse(input)
  if (!parsed.success) return zodFail(parsed.error)
  await db.candidateProfile.update({ where: { userId }, data: parsed.data })
  return ok("Privacy settings saved")
}

export async function uploadResume(userId: string, file: File | null): Promise<ActionResult> {
  if (!file || typeof file === "string") return { ok: false, error: "Choose a file to upload" }
  const profile = await db.candidateProfile.findUniqueOrThrow({ where: { userId }, select: { id: true, resumePath: true } })
  const stored = await putResume(profile.id, new Uint8Array(await file.arrayBuffer()))
  if ("error" in stored) return { ok: false, error: stored.error }
  await db.candidateProfile.update({
    where: { userId },
    data: { resumePath: stored.path, resumeFileName: file.name.slice(0, 200), resumeUploadedAt: new Date() },
  })
  if (profile.resumePath) await deleteResume(profile.resumePath).catch(() => {})
  return ok("Resume uploaded")
}

export async function removeResume(userId: string): Promise<ActionResult> {
  const profile = await db.candidateProfile.findUniqueOrThrow({ where: { userId }, select: { resumePath: true } })
  if (!profile.resumePath) return ok("No resume to remove")
  await db.candidateProfile.update({ where: { userId }, data: { resumePath: null, resumeFileName: null, resumeUploadedAt: null } })
  await deleteResume(profile.resumePath).catch(() => {})
  return ok("Resume removed")
}

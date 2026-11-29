import { db } from "@/lib/db"
import { saveJob } from "@/server/jobs"
import { adminCreateUser } from "@/server/users-admin"
import { uid } from "./db"

/** An approved employer (created by admin, so it skips verification). */
export async function approvedEmployer(companyName = `Approved Co ${uid()}`) {
  const s = uid()
  const admin = await db.user.findUniqueOrThrow({ where: { username: "admin" } })
  const res = await adminCreateUser(admin.id, {
    role: "EMPLOYER", companyName, contactName: "Hiring Lead", contactPhone: "+91 98765 43210",
    gstOrCin: "29ABCDE1234F1Z5", username: `appr${s}`, email: `hr${s}@approved.example`, password: "Secret123",
  })
  if (!res.ok) throw new Error(res.error)
  const employer = await db.employerProfile.findUniqueOrThrow({ where: { userId: res.data!.userId } })
  return { userId: res.data!.userId, employerId: employer.id, username: `appr${s}`, email: `hr${s}@approved.example`, companyName }
}

export const jobInput = (over: Record<string, unknown> = {}) => ({
  title: `Chief Operating Officer ${uid()}`,
  description: "Lead operations across plants and supply chain, reporting to the CEO with a team of 400.",
  location: "Pune",
  minExperienceYears: "15",
  maxExperienceYears: "25",
  ctcMinLakhs: "150",
  ctcMaxLakhs: "250",
  industryId: "",
  functionId: "",
  departmentId: "",
  isConfidential: false,
  questionnaireId: "",
  ...over,
})

export async function publishedJob(userId: string, over: Record<string, unknown> = {}) {
  const res = await saveJob(userId, jobInput(over), { publish: true })
  if (!res.ok) throw new Error(res.error)
  return res.data!.jobId
}

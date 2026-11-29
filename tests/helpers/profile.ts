import { db } from "@/lib/db"
import { registerCandidate } from "@/server/accounts"
import { saveEducation, saveExperience, updateCareer, updatePersonal, uploadResume } from "@/server/profile"
import { uid } from "./db"

export const PDF_BYTES = new TextEncoder().encode("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF")

/** Registers a candidate and fills every default-required field. */
export async function completeCandidate(overrides: { fullName?: string } = {}) {
  const s = uid()
  const input = { fullName: overrides.fullName ?? `Complete ${s}`, username: `full${s}`, email: `full${s}@example.com`, password: "Secret123", consent: true }
  await registerCandidate(input)
  const user = await db.user.findUniqueOrThrow({ where: { username: input.username } })
  const [industry, fn, dept] = await Promise.all([
    db.industry.findUniqueOrThrow({ where: { name: "Information Technology" } }),
    db.jobFunction.findUniqueOrThrow({ where: { name: "Technology" } }),
    db.department.findUniqueOrThrow({ where: { name: "CXO Office" } }),
  ])
  await updatePersonal(user.id, {
    fullName: input.fullName, phone: "+91 90000 12345", dateOfBirth: "1980-05-20", headline: "CTO", summary: "Built platforms",
    currentLocation: "Bengaluru", preferredLocations: ["Bengaluru", "Pune"], languages: ["English", "Kannada"],
  })
  await updateCareer(user.id, {
    experienceYears: "18", experienceMonths: "4", currentCtcLakhs: "90", expectedCtcLakhs: "120", noticePeriodDays: "60",
    teamDirect: "9", teamIndirect: "420", revenueBand: "CR_100_500", spanOfControl: "India engineering",
    industryId: industry.id, functionId: fn.id, departmentId: dept.id,
  })
  await saveEducation(user.id, { qualification: "B.Tech", specialization: "CS", university: "IIT Madras", passingYear: "2002" })
  await saveExperience(user.id, { company: "Infotech Global Ltd", designation: "CTO", companyIndustryId: industry.id, companySize: "LARGE", startMonth: "2015-01", endMonth: "", isCurrent: true })
  await uploadResume(user.id, new File([PDF_BYTES], "cv.pdf", { type: "application/pdf" }))
  const profile = await db.candidateProfile.findUniqueOrThrow({ where: { userId: user.id } })
  return { ...input, userId: user.id, candidateId: profile.id }
}

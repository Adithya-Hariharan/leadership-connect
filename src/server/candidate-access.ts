import "server-only"
import { differenceInMonths, startOfDay } from "date-fns"
import { db } from "@/lib/db"
import { COMPANY_SIZE_SHORT, REVENUE_BAND_LABELS, formatExperience } from "@/lib/labels"
import { audit } from "@/server/audit"
import { type FullProfile, profileInclude } from "@/server/profile"
import { signedResumeUrl } from "@/server/storage"

/*
 * THE privacy rule, in one place. An employer sees a candidate:
 *   "full"       — the candidate applied to one of its jobs (not withdrawn), or accepted its invitation (not revoked)
 *   "anonymous"  — the candidate is discoverable (not HIDDEN) and hasn't blocked this company
 *   "none"       — otherwise, or if the employer isn't APPROVED
 * Every employer-facing read of candidate data must go through getCandidateView / resumeDownloadUrl.
 */
export type AccessLevel = "full" | "anonymous" | "none"

const SUFFIXES = /\b(private|pvt|limited|ltd|llp|inc|incorporated|corp|corporation|co|company|plc|india|the)\b/g

/** "Acme Foods Pvt. Ltd." → "acme foods" — so blocklists survive punctuation and legal suffixes. */
export function normalizeCompany(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(SUFFIXES, " ").replace(/\s+/g, " ").trim()
}

export function isBlocked(companyName: string, blocked: string[]) {
  const company = normalizeCompany(companyName)
  return blocked.some((b) => {
    const n = normalizeCompany(b)
    if (!n) return false
    // Whole-word containment: "acme" blocks "Acme Foods", but "ac" doesn't block "Acme"
    return company === n || ` ${company} `.includes(` ${n} `)
  })
}

export async function accessLevel(employerId: string, candidateId: string): Promise<AccessLevel> {
  const [employer, candidate] = await Promise.all([
    db.employerProfile.findUnique({ where: { id: employerId }, select: { status: true, companyName: true } }),
    db.candidateProfile.findUnique({ where: { id: candidateId }, select: { visibility: true, blockedCompanies: true, user: { select: { isActive: true } } } }),
  ])
  if (!employer || !candidate || employer.status !== "APPROVED" || !candidate.user.isActive) return "none"
  const [applied, accepted] = await Promise.all([
    db.application.count({ where: { candidateId, status: { not: "WITHDRAWN" }, job: { employerId } } }),
    db.invite.count({ where: { candidateId, employerId, status: "ACCEPTED" } }),
  ])
  if (applied || accepted) return "full"
  if (candidate.visibility === "HIDDEN" || isBlocked(employer.companyName, candidate.blockedCompanies)) return "none"
  return "anonymous"
}

/** Experience band for CTC: shown instead of the exact figure, even after unlock in the summary. */
export function ctcBand(lakhs: unknown) {
  if (lakhs == null) return null
  const n = Number(lakhs)
  const bands = [[50, "Under ₹50 L"], [100, "₹50 L – 1 Cr"], [200, "₹1 – 2 Cr"], [500, "₹2 – 5 Cr"]] as const
  return bands.find(([max]) => n < max)?.[1] ?? "₹5 Cr +"
}

/** Everything an employer may see before unlock. No names, contacts, employers, age, exact pay or resume. */
export function anonymousSummary(p: FullProfile) {
  const current = p.experiences.find((e) => e.isCurrent) ?? p.experiences[0]
  const companyLabel = (e: FullProfile["experiences"][number]) =>
    [e.companySize && COMPANY_SIZE_SHORT[e.companySize], e.companyIndustry?.name, "company"].filter(Boolean).join(" ")
  return {
    id: p.id,
    // Stable, non-identifying handle for display, e.g. "Candidate LC-4F2A"
    handle: `LC-${p.id.slice(-4).toUpperCase()}`,
    headline: current?.designation ?? p.headline ?? "Senior leader",
    summary: p.summary,
    visibility: p.visibility,
    totalExperience: formatExperience(p.totalExperienceMonths),
    totalExperienceMonths: p.totalExperienceMonths,
    teamDirect: p.teamDirect,
    teamIndirect: p.teamIndirect,
    revenue: p.revenueBand ? REVENUE_BAND_LABELS[p.revenueBand] : null,
    spanOfControl: p.spanOfControl,
    industry: p.industry?.name ?? null,
    function: p.function?.name ?? null,
    department: p.department?.name ?? null,
    currentLocation: p.currentLocation,
    preferredLocations: p.preferredLocations,
    languages: p.languages,
    expectedCtc: ctcBand(p.expectedCtcLakhs),
    noticePeriodDays: p.noticePeriodDays,
    education: p.educations.map((e) => ({ qualification: e.qualification, specialization: e.specialization, university: e.university })),
    roles: p.experiences.map((e) => ({
      designation: e.designation,
      company: companyLabel(e),
      duration: formatExperience(differenceInMonths(e.endDate ?? new Date(), e.startDate)),
      isCurrent: e.isCurrent,
    })),
  }
}
export type AnonymousSummary = ReturnType<typeof anonymousSummary>

export type CandidateView =
  | { level: "none" }
  | { level: "anonymous"; summary: AnonymousSummary }
  | { level: "full"; summary: AnonymousSummary; profile: FullProfile; email: string }

export async function getCandidateView(employerUserId: string, candidateId: string): Promise<CandidateView> {
  const employer = await db.employerProfile.findUnique({ where: { userId: employerUserId }, select: { id: true } })
  if (!employer) return { level: "none" }
  const level = await accessLevel(employer.id, candidateId)
  if (level === "none") return { level }
  const profile = await db.candidateProfile.findUniqueOrThrow({ where: { id: candidateId }, include: { ...profileInclude, user: { select: { email: true } } } })
  const summary = anonymousSummary(profile)
  if (level === "anonymous") return { level, summary }
  // One audit entry per employer, candidate and day keeps the trail useful without flooding it
  const today = startOfDay(new Date())
  const logged = await db.auditLog.count({
    where: { action: "CV_UNLOCK_VIEW", actorId: employerUserId, targetType: "CandidateProfile", targetId: candidateId, createdAt: { gte: today } },
  })
  if (!logged) await audit(employerUserId, "CV_UNLOCK_VIEW", "CandidateProfile", candidateId)
  return { level, summary, profile, email: profile.user.email }
}

/** Short-lived download link, only with full access; every download is audited. */
export async function resumeDownloadUrl(employerUserId: string, candidateId: string): Promise<{ url: string } | { error: string }> {
  const view = await getCandidateView(employerUserId, candidateId)
  if (view.level !== "full") return { error: "You don’t have access to this resume" }
  if (!view.profile.resumePath) return { error: "This candidate hasn’t uploaded a resume" }
  const ext = view.profile.resumePath.split(".").pop()
  const url = await signedResumeUrl(view.profile.resumePath, `${view.profile.fullName.replace(/[^\w ]/g, "")} - Resume.${ext}`)
  await audit(employerUserId, "RESUME_DOWNLOAD", "CandidateProfile", candidateId)
  return { url }
}

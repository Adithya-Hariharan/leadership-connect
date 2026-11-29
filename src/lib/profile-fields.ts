// Shared definitions behind the admin "resume format", required-field rules and completeness meter.

export type ProfileForCompleteness = {
  phone: string | null
  dateOfBirth: Date | string | null
  headline: string | null
  summary: string | null
  currentLocation: string | null
  preferredLocations: string[]
  languages: string[]
  totalExperienceMonths: number | null
  currentCtcLakhs: unknown
  expectedCtcLakhs: unknown
  noticePeriodDays: number | null
  teamDirect: number | null
  teamIndirect: number | null
  revenueBand: string | null
  spanOfControl: string | null
  industryId: string | null
  functionId: string | null
  departmentId: string | null
  resumePath: string | null
  _count: { educations: number; experiences: number }
}

type P = ProfileForCompleteness
const has = (v: unknown) => v !== null && v !== undefined && v !== ""

export const PROFILE_FIELDS = [
  { key: "phone", label: "Phone number", section: "Personal", filled: (p: P) => has(p.phone) },
  { key: "dateOfBirth", label: "Date of birth", section: "Personal", filled: (p: P) => has(p.dateOfBirth) },
  { key: "headline", label: "Professional headline", section: "Personal", filled: (p: P) => has(p.headline) },
  { key: "summary", label: "Executive summary", section: "Personal", filled: (p: P) => has(p.summary) },
  { key: "currentLocation", label: "Current location", section: "Personal", filled: (p: P) => has(p.currentLocation) },
  { key: "preferredLocations", label: "Preferred locations", section: "Personal", filled: (p: P) => p.preferredLocations.length > 0 },
  { key: "languages", label: "Languages known", section: "Personal", filled: (p: P) => p.languages.length > 0 },
  { key: "totalExperienceMonths", label: "Total experience", section: "Leadership", filled: (p: P) => has(p.totalExperienceMonths) },
  { key: "teamDirect", label: "Direct reports", section: "Leadership", filled: (p: P) => has(p.teamDirect) },
  { key: "teamIndirect", label: "Indirect team size", section: "Leadership", filled: (p: P) => has(p.teamIndirect) },
  { key: "revenueBand", label: "Revenue / turnover handled", section: "Leadership", filled: (p: P) => has(p.revenueBand) },
  { key: "spanOfControl", label: "Span of control / region", section: "Leadership", filled: (p: P) => has(p.spanOfControl) },
  { key: "industryId", label: "Industry", section: "Leadership", filled: (p: P) => has(p.industryId) },
  { key: "functionId", label: "Function", section: "Leadership", filled: (p: P) => has(p.functionId) },
  { key: "departmentId", label: "Department", section: "Leadership", filled: (p: P) => has(p.departmentId) },
  { key: "currentCtcLakhs", label: "Current CTC", section: "Compensation", filled: (p: P) => has(p.currentCtcLakhs) },
  { key: "expectedCtcLakhs", label: "Expected CTC", section: "Compensation", filled: (p: P) => has(p.expectedCtcLakhs) },
  { key: "noticePeriodDays", label: "Notice period", section: "Compensation", filled: (p: P) => has(p.noticePeriodDays) },
  { key: "education", label: "At least one qualification", section: "Education", filled: (p: P) => p._count.educations > 0 },
  { key: "experience", label: "At least one role", section: "Experience", filled: (p: P) => p._count.experiences > 0 },
  { key: "resume", label: "Resume upload", section: "Resume", filled: (p: P) => has(p.resumePath) },
] as const

export type ProfileFieldKey = (typeof PROFILE_FIELDS)[number]["key"]

export const RESUME_SECTIONS = [
  { key: "summary", label: "Executive summary" },
  { key: "leadership", label: "Leadership snapshot (team, revenue, span)" },
  { key: "experience", label: "Work experience" },
  { key: "education", label: "Education" },
  { key: "languages", label: "Languages" },
  { key: "locations", label: "Current & preferred locations" },
] as const
export type ResumeSectionKey = (typeof RESUME_SECTIONS)[number]["key"]

export type ResumeFormat = {
  sections: { key: ResumeSectionKey; enabled: boolean }[]
  required: ProfileFieldKey[]
}

export const DEFAULT_RESUME_FORMAT: ResumeFormat = {
  sections: RESUME_SECTIONS.map((s) => ({ key: s.key, enabled: true })),
  required: [
    "phone", "dateOfBirth", "currentLocation", "preferredLocations", "languages", "totalExperienceMonths",
    "teamDirect", "teamIndirect", "revenueBand", "spanOfControl", "industryId", "functionId", "departmentId",
    "expectedCtcLakhs", "noticePeriodDays", "education", "experience", "resume",
  ],
}

export function completeness(profile: P, required: readonly ProfileFieldKey[]) {
  const fields = PROFILE_FIELDS.filter((f) => required.includes(f.key))
  const missing = fields.filter((f) => !f.filled(profile))
  const percent = fields.length ? Math.round(((fields.length - missing.length) / fields.length) * 100) : 100
  return { percent, missing: missing.map((f) => ({ key: f.key, label: f.label, section: f.section })), complete: missing.length === 0 }
}

import type {
  ApplicationStatus,
  CompanySize,
  EmployerStatus,
  InviteStatus,
  JobStatus,
  RevenueBand,
  Visibility,
} from "@prisma/client"

export const REVENUE_BAND_LABELS: Record<RevenueBand, string> = {
  UNDER_10_CR: "Under ₹10 Cr",
  CR_10_50: "₹10–50 Cr",
  CR_50_100: "₹50–100 Cr",
  CR_100_500: "₹100–500 Cr",
  CR_500_1000: "₹500–1,000 Cr",
  ABOVE_1000_CR: "Above ₹1,000 Cr",
}

export const COMPANY_SIZE_LABELS: Record<CompanySize, string> = {
  STARTUP: "Startup (under 50)",
  SMALL: "Small (50–200)",
  MID: "Mid-size (200–1,000)",
  LARGE: "Large (1,000–10,000)",
  ENTERPRISE: "Enterprise (10,000+)",
}

// Used in anonymised profiles: "Large FMCG company"
export const COMPANY_SIZE_SHORT: Record<CompanySize, string> = {
  STARTUP: "Startup",
  SMALL: "Small",
  MID: "Mid-size",
  LARGE: "Large",
  ENTERPRISE: "Enterprise",
}

export const VISIBILITY_LABELS: Record<Visibility, string> = {
  ACTIVE: "Actively looking",
  OPEN: "Open to offers",
  HIDDEN: "Hidden from employers",
}

export const EMPLOYER_STATUS_LABELS: Record<EmployerStatus, string> = {
  PENDING: "Pending approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  SUSPENDED: "Suspended",
}

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  EXPIRED: "Expired",
  CLOSED: "Closed",
  DELETED: "Deleted",
}

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  APPLIED: "Applied",
  SHORTLISTED: "Shortlisted",
  REJECTED: "Rejected",
  SELECTED: "Selected",
  WITHDRAWN: "Withdrawn",
}

export const INVITE_STATUS_LABELS: Record<InviteStatus, string> = {
  SENT: "Awaiting response",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  EXPIRED: "Expired",
  REVOKED: "Access revoked",
}

export function formatExperience(months: number | null | undefined) {
  if (months == null) return "—"
  const y = Math.floor(months / 12)
  const m = months % 12
  if (y === 0) return `${m} mo`
  return m ? `${y} yr ${m} mo` : `${y} yr`
}

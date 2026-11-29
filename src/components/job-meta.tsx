import { formatDistanceToNowStrict, isPast } from "date-fns"
import { Briefcase, Clock, IndianRupee, MapPin } from "lucide-react"

type JobLike = {
  location: string
  minExperienceYears: number | null
  maxExperienceYears: number | null
  ctcMinLakhs: unknown
  ctcMaxLakhs: unknown
  expiresAt?: Date | null
  status?: string
}

export function experienceRange(j: JobLike) {
  const { minExperienceYears: a, maxExperienceYears: b } = j
  if (a == null && b == null) return null
  if (a != null && b != null) return `${a}–${b} yrs`
  return a != null ? `${a}+ yrs` : `Up to ${b} yrs`
}

export function ctcRange(j: JobLike) {
  const a = j.ctcMinLakhs != null ? Number(j.ctcMinLakhs) : null
  const b = j.ctcMaxLakhs != null ? Number(j.ctcMaxLakhs) : null
  const fmt = (n: number) => (n >= 100 ? `₹${(n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })} Cr` : `₹${n} L`)
  if (a == null && b == null) return null
  if (a != null && b != null) return `${fmt(a)} – ${fmt(b)}`
  return a != null ? `From ${fmt(a)}` : `Up to ${fmt(b!)}`
}

export function expiryText(expiresAt: Date | null | undefined) {
  if (!expiresAt) return null
  return isPast(expiresAt) ? `Expired ${formatDistanceToNowStrict(expiresAt)} ago` : `Expires in ${formatDistanceToNowStrict(expiresAt)}`
}

export function JobMeta({ job, showExpiry }: { job: JobLike; showExpiry?: boolean }) {
  const exp = experienceRange(job)
  const ctc = ctcRange(job)
  const expiry = showExpiry && job.status === "ACTIVE" ? expiryText(job.expiresAt) : null
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
      <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" />{job.location}</span>
      {exp && <span className="inline-flex items-center gap-1.5"><Briefcase className="size-3.5" />{exp}</span>}
      {ctc && <span className="inline-flex items-center gap-1.5"><IndianRupee className="size-3.5" />{ctc}</span>}
      {expiry && <span className="inline-flex items-center gap-1.5"><Clock className="size-3.5" />{expiry}</span>}
    </p>
  )
}

import Link from "next/link"
import { format } from "date-fns"
import { EmptyState } from "@/components/stat-card"
import { StatusBadge } from "@/components/status-badge"
import { Card } from "@/components/ui/card"
import { APPLICATION_STATUS_LABELS, formatExperience } from "@/lib/labels"
import { cn } from "@/lib/utils"
import { listJobApplicants } from "@/server/applications"
import { StatusButtons } from "./status-buttons"

const TABS = [
  { value: "", label: "All active" },
  { value: "APPLIED", label: "New" },
  { value: "SHORTLISTED", label: "Shortlisted" },
  { value: "SELECTED", label: "Selected" },
  { value: "REJECTED", label: "Rejected" },
] as const

export async function Applicants({ employerUserId, jobId, tab }: { employerUserId: string; jobId: string; tab: string }) {
  const data = await listJobApplicants(employerUserId, jobId, tab)
  if (!data) return null
  const { rows, counts } = data
  const activeTotal = (counts.APPLIED ?? 0) + (counts.SHORTLISTED ?? 0) + (counts.SELECTED ?? 0) + (counts.REJECTED ?? 0)
  return (
    <section className="mt-8" aria-labelledby="applicants-title">
      <h2 id="applicants-title" className="mb-3 text-xl font-semibold">Applicants</h2>
      <nav className="mb-4 inline-flex flex-wrap rounded-lg bg-muted p-1" aria-label="Applicant status">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={`/employer/jobs/${jobId}${t.value ? `?tab=${t.value}` : ""}`}
            scroll={false}
            aria-current={t.value === tab ? "page" : undefined}
            className={cn("rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground", t.value === tab && "bg-background text-foreground shadow-sm")}
          >
            {t.label} <span className="ml-1 tabular-nums opacity-70">{t.value ? counts[t.value] ?? 0 : activeTotal}</span>
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <EmptyState title="No applicants here yet" body="You can also search candidates and invite them to this job." />
      ) : (
        <div className="grid gap-3">
          {rows.map((a) => (
            <Card key={a.id} className="flex-row flex-wrap items-center gap-4 px-5 py-4" data-testid="applicant-row">
              <div className="min-w-56 flex-1">
                <Link href={`/employer/candidates/${a.candidate.id}?job=${jobId}`} className="font-semibold hover:underline">
                  {a.candidate.fullName}
                </Link>
                {!a.viewedAt && <StatusBadge tone="info" label="New" className="ml-2" />}
                <p className="text-sm text-muted-foreground">{a.candidate.headline ?? "—"}</p>
                <p className="text-xs text-muted-foreground">
                  {formatExperience(a.candidate.totalExperienceMonths)} · {a.candidate.currentLocation ?? "—"}
                  {a.candidate.noticePeriodDays != null && ` · ${a.candidate.noticePeriodDays}-day notice`} · applied {format(a.appliedAt, "d MMM")}
                </p>
              </div>
              <StatusBadge status={a.status} label={APPLICATION_STATUS_LABELS[a.status]} />
              <StatusButtons id={a.id} status={a.status} />
            </Card>
          ))}
        </div>
      )}
    </section>
  )
}

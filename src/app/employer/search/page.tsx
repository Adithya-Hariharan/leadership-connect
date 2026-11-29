import type { Metadata } from "next"
import Link from "next/link"
import { EyeOff, Send, ShieldCheck } from "lucide-react"
import { PageHeader } from "@/components/app-shell"
import { ListToolbar } from "@/components/list-toolbar"
import { Pagination } from "@/components/pagination"
import { EmptyState } from "@/components/stat-card"
import { StatusBadge } from "@/components/status-badge"
import { Card } from "@/components/ui/card"
import { REVENUE_BAND_LABELS } from "@/lib/labels"
import { approvedEmployer } from "@/server/current"
import { inviteUsage, searchCandidates } from "@/server/invites"
import { masterOptions } from "@/server/masters"

export const metadata: Metadata = { title: "Search candidates" }

type SP = { q?: string; industry?: string; function?: string; department?: string; location?: string; minExp?: string; maxExp?: string; revenue?: string; page?: string }

export default async function SearchCandidates({ searchParams }: { searchParams: Promise<SP> }) {
  const [{ user, employer }, sp, options] = await Promise.all([approvedEmployer(), searchParams, masterOptions()])
  const page = Number(sp.page) || 1
  const [{ rows, total, pages }, usage] = await Promise.all([searchCandidates(user.id, { ...sp, page }), inviteUsage(employer.id)])
  return (
    <>
      <PageHeader
        title="Search leaders"
        description="You see anonymous summaries. Names, employers, contacts and resumes unlock when a candidate accepts your invitation."
        actions={
          <span className="rounded-lg border bg-card px-3 py-1.5 text-sm" data-testid="invite-usage">
            <span className="font-semibold tabular-nums">{usage.remaining}</span> of {usage.limit} invitations left this month
          </span>
        }
      />
      <ListToolbar
        placeholder="Role, expertise or region, e.g. CFO"
        filters={[
          { param: "industry", label: "All industries", options: options.industries },
          { param: "function", label: "All functions", options: options.functions },
          { param: "department", label: "All departments", options: options.departments },
          { param: "revenue", label: "Any revenue handled", options: Object.entries(REVENUE_BAND_LABELS).map(([value, label]) => ({ value, label: `${label} or more` })) },
        ]}
        textFilters={[
          { param: "location", label: "Location" },
          { param: "minExp", label: "Min years", type: "number", width: "w-28" },
          { param: "maxExp", label: "Max years", type: "number", width: "w-28" },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState title="No candidates match" body="Try widening the experience range or removing a filter." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {rows.map(({ summary: s, invite }) => (
            <Card key={s.id} className="relative gap-3 px-5 py-4 transition hover:border-primary/40 hover:shadow-md" data-testid="candidate-card">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary"><EyeOff className="size-4" /></span>
                <div className="min-w-0 flex-1">
                  <Link href={`/employer/candidates/${s.id}`} className="font-heading text-lg leading-tight font-semibold after:absolute after:inset-0">
                    {s.headline}
                  </Link>
                  <p className="text-xs text-muted-foreground">{s.handle} · {[s.industry, s.function].filter(Boolean).join(" · ")}</p>
                </div>
                {s.visibility === "ACTIVE" && <StatusBadge tone="success" label="Actively looking" />}
              </div>
              <dl className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-muted px-2 py-1.5"><dt className="text-[11px] text-muted-foreground">Experience</dt><dd className="text-sm font-semibold">{s.totalExperience}</dd></div>
                <div className="rounded-lg bg-muted px-2 py-1.5"><dt className="text-[11px] text-muted-foreground">Team</dt><dd className="text-sm font-semibold">{s.teamIndirect?.toLocaleString("en-IN") ?? "—"}</dd></div>
                <div className="rounded-lg bg-muted px-2 py-1.5"><dt className="text-[11px] text-muted-foreground">Revenue</dt><dd className="truncate text-sm font-semibold">{s.revenue ?? "—"}</dd></div>
              </dl>
              <p className="text-xs text-muted-foreground">
                {s.currentLocation ?? "—"}{s.noticePeriodDays != null && ` · ${s.noticePeriodDays}-day notice`}{s.expectedCtc && ` · expects ${s.expectedCtc}`}
              </p>
              {invite && (
                <p className="flex items-center gap-1.5 text-xs font-medium">
                  {invite === "ACCEPTED" ? <><ShieldCheck className="size-3.5 text-success" /> Profile shared with you</> : <><Send className="size-3.5 text-warning" /> Invitation pending</>}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
      <Pagination page={page} pages={pages} total={total} searchParams={sp} basePath="/employer/search" />
    </>
  )
}

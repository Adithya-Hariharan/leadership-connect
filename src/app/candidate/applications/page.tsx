import type { Metadata } from "next"
import Link from "next/link"
import { format } from "date-fns"
import { Building2, EyeOff } from "lucide-react"
import { PageHeader } from "@/components/app-shell"
import { EmptyState } from "@/components/stat-card"
import { StatusBadge } from "@/components/status-badge"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { APPLICATION_STATUS_LABELS } from "@/lib/labels"
import { cn } from "@/lib/utils"
import { listCandidateApplications } from "@/server/applications"
import { currentCandidate } from "@/server/current"
import { WithdrawButton } from "./withdraw-button"

export const metadata: Metadata = { title: "My applications" }

const TABS = [
  { value: "", label: "All" },
  { value: "APPLIED", label: "Applied" },
  { value: "SHORTLISTED", label: "Shortlisted" },
  { value: "SELECTED", label: "Selected" },
  { value: "REJECTED", label: "Not selected" },
  { value: "WITHDRAWN", label: "Withdrawn" },
]

export default async function Applications({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [{ user }, { status = "" }] = await Promise.all([currentCandidate(), searchParams])
  const apps = await listCandidateApplications(user.id, status)
  return (
    <>
      <PageHeader title="My applications" description="Every employer you’ve applied to can see your full profile. Withdraw an application to stop sharing through it." />
      <nav className="mb-5 inline-flex flex-wrap rounded-lg bg-muted p-1" aria-label="Application status">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={t.value ? `/candidate/applications?status=${t.value}` : "/candidate/applications"}
            aria-current={t.value === status ? "page" : undefined}
            className={cn("rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground", t.value === status && "bg-background text-foreground shadow-sm")}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {apps.length === 0 ? (
        <EmptyState title="No applications here" action={<Link href="/candidate/jobs" className={buttonVariants()}>Browse jobs</Link>} />
      ) : (
        <div className="grid gap-3">
          {apps.map((a) => (
            <Card key={a.id} className="flex-row flex-wrap items-center gap-4 px-5 py-4" data-testid="application-row">
              <div className="min-w-56 flex-1">
                <p className="font-heading text-lg font-semibold">{a.job.title}</p>
                <p className="flex items-center gap-1.5 text-sm">
                  {a.company.confidential ? <EyeOff className="size-4 text-gold" /> : <Building2 className="size-4 text-muted-foreground" />}
                  {a.company.name} · {a.job.location}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Applied {format(a.appliedAt, "d MMM yyyy")}
                  {a.status !== "APPLIED" && ` · updated ${format(a.statusUpdatedAt, "d MMM yyyy")}`}
                  {a.viewedAt && a.status === "APPLIED" && " · viewed by employer"}
                </p>
              </div>
              <StatusBadge status={a.status} label={APPLICATION_STATUS_LABELS[a.status]} />
              {(a.status === "APPLIED" || a.status === "SHORTLISTED") && <WithdrawButton id={a.id} />}
            </Card>
          ))}
        </div>
      )}
    </>
  )
}

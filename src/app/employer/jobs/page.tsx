import type { Metadata } from "next"
import Link from "next/link"
import { Plus, Users } from "lucide-react"
import { PageHeader } from "@/components/app-shell"
import { JobMeta } from "@/components/job-meta"
import { EmptyState } from "@/components/stat-card"
import { StatusBadge } from "@/components/status-badge"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { JOB_STATUS_LABELS } from "@/lib/labels"
import { cn } from "@/lib/utils"
import { approvedEmployer } from "@/server/current"
import { listEmployerJobs } from "@/server/jobs"

export const metadata: Metadata = { title: "Jobs" }

const TABS = [
  { value: "", label: "All" },
  { value: "ACTIVE", label: "Active" },
  { value: "DRAFT", label: "Drafts" },
  { value: "EXPIRED", label: "Expired" },
  { value: "CLOSED", label: "Closed" },
]

export default async function EmployerJobs({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [{ user }, { status = "" }] = await Promise.all([approvedEmployer(), searchParams])
  const jobs = await listEmployerJobs(user.id, status)
  return (
    <>
      <PageHeader
        title="Jobs"
        description="Postings stay live for 30 days. Renew them any time to extend by another 30 days."
        actions={<Link href="/employer/jobs/new" className={buttonVariants()}><Plus /> Post a job</Link>}
      />
      <nav className="mb-5 inline-flex flex-wrap rounded-lg bg-muted p-1" aria-label="Job status">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={t.value ? `/employer/jobs?status=${t.value}` : "/employer/jobs"}
            aria-current={t.value === status ? "page" : undefined}
            className={cn("rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground", t.value === status && "bg-background text-foreground shadow-sm")}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {jobs.length === 0 ? (
        <EmptyState
          title="No jobs here yet"
          body="Post a leadership role. You can keep it confidential and attach screening questions."
          action={<Link href="/employer/jobs/new" className={buttonVariants()}><Plus /> Post a job</Link>}
        />
      ) : (
        <div className="grid gap-3">
          {jobs.map((j) => (
            <Card key={j.id} className="relative gap-2 px-5 py-4 transition hover:border-primary/40 hover:shadow-md" data-testid="employer-job">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/employer/jobs/${j.id}`} className="font-heading text-lg font-semibold after:absolute after:inset-0">{j.title}</Link>
                <StatusBadge status={j.status} label={JOB_STATUS_LABELS[j.status]} />
                {j.isConfidential && <StatusBadge tone="gold" label="Confidential" />}
                <span className="ml-auto inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Users className="size-4" /> {j._count.applications} applicant{j._count.applications === 1 ? "" : "s"}
                </span>
              </div>
              <JobMeta job={j} showExpiry />
            </Card>
          ))}
        </div>
      )}
    </>
  )
}

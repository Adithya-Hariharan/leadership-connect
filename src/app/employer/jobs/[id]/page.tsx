import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { format } from "date-fns"
import { ArrowLeft, Pencil } from "lucide-react"
import { JobMeta } from "@/components/job-meta"
import { StatusBadge } from "@/components/status-badge"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { JOB_STATUS_LABELS } from "@/lib/labels"
import { approvedEmployer } from "@/server/current"
import { getEmployerJob } from "@/server/jobs"
import { Applicants } from "./applicants"
import { JobActions } from "./job-actions"

export const metadata: Metadata = { title: "Job" }

export default async function EmployerJobDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; tab?: string }> }) {
  const [{ user }, { id }, { saved, tab = "" }] = await Promise.all([approvedEmployer(), params, searchParams])
  const job = await getEmployerJob(user.id, id)
  if (!job) notFound()
  return (
    <>
      <Link href="/employer/jobs" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Jobs
      </Link>
      {saved && (
        <p className="mb-4 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm" role="status">
          {saved === "published" ? "Your job is live for 30 days." : "Saved."}
        </p>
      )}
      <div className="mb-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold md:text-3xl">{job.title}</h1>
        <StatusBadge status={job.status} label={JOB_STATUS_LABELS[job.status]} />
        {job.isConfidential && <StatusBadge tone="gold" label="Confidential" />}
      </div>
      <JobMeta job={job} showExpiry />
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={`/employer/jobs/${job.id}/edit`} className={buttonVariants({ variant: "outline", size: "sm" })}><Pencil /> Edit</Link>
        <JobActions id={job.id} status={job.status} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Card>
          <CardHeader><CardTitle>Role description</CardTitle></CardHeader>
          <CardContent><p className="text-sm leading-relaxed whitespace-pre-line">{job.description}</p></CardContent>
        </Card>
        <Card className="self-start">
          <CardHeader><CardTitle>Details</CardTitle></CardHeader>
          <CardContent>
            <dl className="grid gap-2 text-sm">
              <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Industry</dt><dd>{job.industry?.name ?? "—"}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Function</dt><dd>{job.function?.name ?? "—"}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Department</dt><dd>{job.department?.name ?? "—"}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Posted</dt><dd>{job.publishedAt ? format(job.publishedAt, "d MMM yyyy") : "Not yet"}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Expires</dt><dd data-testid="job-expires">{job.expiresAt ? format(job.expiresAt, "d MMM yyyy") : "—"}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Applicants</dt><dd>{job._count.applications}</dd></div>
            </dl>
          </CardContent>
        </Card>
      </div>
      <Applicants employerUserId={user.id} jobId={job.id} tab={tab} />
    </>
  )
}

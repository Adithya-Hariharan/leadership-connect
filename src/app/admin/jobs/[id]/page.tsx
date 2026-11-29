import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { JobMeta } from "@/components/job-meta"
import { StatusBadge } from "@/components/status-badge"
import { db } from "@/lib/db"
import { JOB_STATUS_LABELS } from "@/lib/labels"
import { jobFormOptions, jobToForm } from "@/server/job-form-data"
import { jobInclude } from "@/server/jobs"
import { AdminJobControls } from "./admin-job-controls"

export const metadata: Metadata = { title: "Job" }

export default async function AdminJobDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const job = await db.job.findUnique({ where: { id }, include: { ...jobInclude, employer: { select: { ...jobInclude.employer.select, userId: true } } } })
  if (!job) notFound()
  const options = await jobFormOptions(job.employer.userId)
  return (
    <>
      <Link href="/admin/jobs" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All jobs
      </Link>
      <div className="mb-1 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold md:text-3xl">{job.title}</h1>
        <StatusBadge status={job.status} label={JOB_STATUS_LABELS[job.status]} />
        {job.isConfidential && <StatusBadge tone="gold" label="Confidential" />}
      </div>
      <p className="mb-2 text-sm">
        Posted by{" "}
        <Link href={`/admin/employers/${job.employer.id}`} className="font-medium text-primary hover:underline">{job.employer.companyName}</Link>
        {" · "}{job._count.applications} applicants
      </p>
      <JobMeta job={job} showExpiry />
      <AdminJobControls id={job.id} status={job.status} initial={jobToForm(job)} options={options} />
    </>
  )
}

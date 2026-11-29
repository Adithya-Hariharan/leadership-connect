import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { format } from "date-fns"
import { ArrowLeft, Building2, EyeOff, Globe } from "lucide-react"
import { JobMeta } from "@/components/job-meta"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { db } from "@/lib/db"
import { currentCandidate } from "@/server/current"
import { getLiveJob, publicCompany } from "@/server/jobs"
import { profileStatus } from "@/server/profile"
import { ApplyCard } from "./apply-card"

export const metadata: Metadata = { title: "Job" }

export default async function CandidateJobDetail({ params }: { params: Promise<{ id: string }> }) {
  const [{ user, candidate }, { id }] = await Promise.all([currentCandidate(), params])
  const job = await getLiveJob(id)
  if (!job) notFound()
  const company = publicCompany(job)
  const [status, application] = await Promise.all([
    profileStatus(user.id),
    db.application.findUnique({ where: { jobId_candidateId: { jobId: job.id, candidateId: candidate.id } }, select: { status: true } }),
  ])
  return (
    <>
      <Link href="/candidate/jobs" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All jobs
      </Link>
      <h1 className="text-2xl font-semibold md:text-3xl">{job.title}</h1>
      <p className="mt-1 mb-2 flex items-center gap-1.5 font-medium" data-testid="job-company">
        {company.confidential ? <EyeOff className="size-4 text-gold" /> : <Building2 className="size-4 text-muted-foreground" />}
        {company.name}
      </p>
      <JobMeta job={job} />
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardHeader><CardTitle>About the role</CardTitle></CardHeader>
          <CardContent><p className="text-sm leading-relaxed whitespace-pre-line">{job.description}</p></CardContent>
        </Card>
        <div className="grid content-start gap-4">
          <ApplyCard
            jobId={job.id}
            questions={job.questionnaire?.questions ?? []}
            applied={application?.status ?? null}
            missing={status.missing.map((m) => m.label)}
          />
          <Card>
            <CardHeader><CardTitle>At a glance</CardTitle></CardHeader>
            <CardContent>
              <dl className="grid gap-2 text-sm">
                <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Industry</dt><dd>{job.industry?.name ?? "—"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Function</dt><dd>{job.function?.name ?? "—"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Department</dt><dd>{job.department?.name ?? "—"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Posted</dt><dd>{job.publishedAt && format(job.publishedAt, "d MMM yyyy")}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Apply by</dt><dd>{job.expiresAt && format(job.expiresAt, "d MMM yyyy")}</dd></div>
                {!company.confidential && job.employer.website && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">Website</dt>
                    <dd><a href={job.employer.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><Globe className="size-3.5" />Visit</a></dd>
                  </div>
                )}
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}

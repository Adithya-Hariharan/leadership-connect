import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, ShieldCheck } from "lucide-react"
import { AnonymousProfile } from "@/components/anonymous-profile"
import { StandardResume } from "@/components/standard-resume"
import { StatusBadge } from "@/components/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { db } from "@/lib/db"
import { APPLICATION_STATUS_LABELS } from "@/lib/labels"
import type { Answer } from "@/server/applications"
import { markViewed } from "@/server/applications"
import { getCandidateView } from "@/server/candidate-access"
import { approvedEmployer } from "@/server/current"
import { getResumeFormat } from "@/server/resume-format"
import { StatusButtons } from "../../jobs/[id]/status-buttons"
import { formatDistanceToNow } from "date-fns"
import { inviteUsage } from "@/server/invites"
import { InviteCard } from "./invite-card"
import { ResumeDownload } from "./resume-download"

export const metadata: Metadata = { title: "Candidate" }

export default async function EmployerCandidate({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ job?: string }> }) {
  const [{ user, employer }, { id }, { job: jobId }] = await Promise.all([approvedEmployer(), params, searchParams])
  const view = await getCandidateView(user.id, id)
  if (view.level === "none") notFound()

  // The application context (answers + pipeline), only for this employer's own job
  const application = jobId
    ? await db.application.findFirst({
        where: { jobId, candidateId: id, job: { employerId: employer.id } },
        include: { job: { select: { id: true, title: true } } },
      })
    : null
  if (application) await markViewed(user.id, application.job.id, id)
  const answers = (application?.answers ?? []) as Answer[]
  const format = view.level === "full" ? await getResumeFormat() : null
  const [activeJobs, pendingInvite, usage] =
    view.level === "anonymous"
      ? await Promise.all([
          db.job.findMany({ where: { employerId: employer.id, status: "ACTIVE" }, select: { id: true, title: true }, orderBy: { publishedAt: "desc" } }),
          db.invite.findFirst({ where: { employerId: employer.id, candidateId: id, status: "SENT", expiresAt: { gt: new Date() } }, select: { id: true, expiresAt: true } }),
          inviteUsage(employer.id),
        ])
      : [[], null, { remaining: 0 }]

  return (
    <>
      <Link href={application ? `/employer/jobs/${application.job.id}` : "/employer/search"} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {application ? application.job.title : "Search"}
      </Link>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          {view.level === "full" ? (
            <StandardResume profile={view.profile} format={format!} email={view.email} />
          ) : (
            <AnonymousProfile s={view.summary} />
          )}
        </div>
        <div className="grid content-start gap-4">
          {view.level === "full" ? (
            <Card className="border-success/40">
              <CardContent className="grid gap-3">
                <p className="flex items-center gap-2 text-sm font-medium text-success"><ShieldCheck className="size-4" /> Full profile shared with you</p>
                <ResumeDownload candidateId={id} hasResume={!!view.profile.resumePath} />
                <p className="text-xs text-muted-foreground">Views and downloads are logged. Use this data only for this hiring process.</p>
              </CardContent>
            </Card>
          ) : (
            <>
              <Card data-testid="locked-card">
                <CardContent className="grid gap-2 text-sm">
                  <p className="font-medium">Name, contacts, employers and resume are hidden</p>
                  <p className="text-muted-foreground">They unlock when the candidate accepts your invitation.</p>
                </CardContent>
              </Card>
              <InviteCard
                candidateId={id}
                jobs={activeJobs.map((j) => ({ value: j.id, label: j.title }))}
                pending={pendingInvite ? { id: pendingInvite.id, expiresIn: `expires ${formatDistanceToNow(pendingInvite.expiresAt, { addSuffix: true })}` } : null}
                remaining={usage.remaining}
              />
            </>
          )}
          {application && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2">
                  Application
                  <StatusBadge status={application.status} label={APPLICATION_STATUS_LABELS[application.status]} />
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4">
                <StatusButtons id={application.id} status={application.status} />
                {answers.length > 0 && (
                  <dl className="grid gap-3 text-sm" data-testid="answers">
                    {answers.map((a) => (
                      <div key={a.questionId}>
                        <dt className="text-muted-foreground">{a.question}</dt>
                        <dd className="font-medium whitespace-pre-line">{a.answer}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}

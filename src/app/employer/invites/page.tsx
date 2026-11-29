import type { Metadata } from "next"
import Link from "next/link"
import { format } from "date-fns"
import { PageHeader } from "@/components/app-shell"
import { EmptyState } from "@/components/stat-card"
import { StatusBadge } from "@/components/status-badge"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { INVITE_STATUS_LABELS } from "@/lib/labels"
import { cn } from "@/lib/utils"
import { approvedEmployer } from "@/server/current"
import { inviteUsage, listEmployerInvites } from "@/server/invites"

export const metadata: Metadata = { title: "Invitations" }

const TABS = [
  { value: "", label: "All" },
  { value: "SENT", label: "Pending" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "DECLINED", label: "Declined" },
  { value: "EXPIRED", label: "Expired" },
  { value: "REVOKED", label: "Revoked" },
]

export default async function EmployerInvites({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [{ user, employer }, { status = "" }] = await Promise.all([approvedEmployer(), searchParams])
  const [rows, usage] = await Promise.all([listEmployerInvites(user.id, status), inviteUsage(employer.id)])
  return (
    <>
      <PageHeader
        title="Invitations"
        description="Track who you’ve invited. Names appear only once a candidate accepts."
        actions={<Link href="/employer/search" className={buttonVariants()}>Search leaders</Link>}
      />
      <Card className="mb-5 max-w-md gap-2 px-5 py-4">
        <p className="text-sm"><span className="font-semibold tabular-nums">{usage.used}</span> of {usage.limit} invitations used this month</p>
        <Progress value={(usage.used / Math.max(usage.limit, 1)) * 100} aria-label="Monthly invitations used" />
      </Card>
      <nav className="mb-5 inline-flex flex-wrap rounded-lg bg-muted p-1" aria-label="Invitation status">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={t.value ? `/employer/invites?status=${t.value}` : "/employer/invites"}
            aria-current={t.value === status ? "page" : undefined}
            className={cn("rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground", t.value === status && "bg-background text-foreground shadow-sm")}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <EmptyState title="No invitations here" body="Search for leaders and invite the ones who fit." />
      ) : (
        <div className="grid gap-3">
          {rows.map((r) => (
            <Card key={r.id} className="relative flex-row flex-wrap items-center gap-4 px-5 py-4" data-testid="invite-row">
              <div className="min-w-56 flex-1">
                <Link href={`/employer/candidates/${r.candidateId}`} className="font-semibold after:absolute after:inset-0 hover:underline">
                  {r.candidateName ?? `${r.summary.headline} (${r.summary.handle})`}
                </Link>
                <p className="text-sm text-muted-foreground">{r.job ? `For ${r.job.title}` : "General invitation"} · sent {format(r.sentAt, "d MMM yyyy")}</p>
                {r.status === "DECLINED" && r.declineReason && <p className="mt-1 text-sm">“{r.declineReason}”</p>}
              </div>
              <StatusBadge status={r.status} label={INVITE_STATUS_LABELS[r.status]} />
            </Card>
          ))}
        </div>
      )}
    </>
  )
}

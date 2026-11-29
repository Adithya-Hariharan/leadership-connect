import type { Metadata } from "next"
import Link from "next/link"
import { format, formatDistanceToNowStrict } from "date-fns"
import { Building2, Globe } from "lucide-react"
import { PageHeader } from "@/components/app-shell"
import { EmptyState } from "@/components/stat-card"
import { StatusBadge } from "@/components/status-badge"
import { Card } from "@/components/ui/card"
import { COMPANY_SIZE_SHORT, INVITE_STATUS_LABELS } from "@/lib/labels"
import { cn } from "@/lib/utils"
import { currentCandidate } from "@/server/current"
import { listCandidateInvites } from "@/server/invites"
import { profileStatus } from "@/server/profile"
import { InviteResponse, RevokeButton } from "./invite-response"

export const metadata: Metadata = { title: "Invitations" }

const TABS = [
  { value: "", label: "All" },
  { value: "SENT", label: "Awaiting reply" },
  { value: "ACCEPTED", label: "Shared" },
  { value: "DECLINED", label: "Declined" },
]

export default async function CandidateInvites({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const [{ user }, { status = "" }] = await Promise.all([currentCandidate(), searchParams])
  const [rows, { complete }] = await Promise.all([listCandidateInvites(user.id, status), profileStatus(user.id)])
  const now = new Date()
  return (
    <>
      <PageHeader
        title="Invitations"
        description="Employers who want to see your full profile. Accepting shares your name, contacts, employers and resume with that company only. You can revoke access later."
      />
      <nav className="mb-5 inline-flex flex-wrap rounded-lg bg-muted p-1" aria-label="Invitation status">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={t.value ? `/candidate/invitations?status=${t.value}` : "/candidate/invitations"}
            aria-current={t.value === status ? "page" : undefined}
            className={cn("rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground", t.value === status && "bg-background text-foreground shadow-sm")}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <EmptyState title="No invitations yet" body="Keep your profile complete and visible. Verified employers will reach out." />
      ) : (
        <div className="grid gap-4">
          {rows.map((r) => {
            const open = r.status === "SENT" && r.expiresAt > now
            const shownStatus = r.status === "SENT" && !open ? "EXPIRED" : r.status
            return (
              <Card key={r.id} className={cn("gap-3 px-5 py-4", open && "border-primary/40")} data-testid="invitation">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 font-heading text-lg font-semibold">
                      <Building2 className="size-4 text-muted-foreground" /> {r.employer.companyName}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {[r.employer.companySize && COMPANY_SIZE_SHORT[r.employer.companySize], r.employer.industry?.name].filter(Boolean).join(" · ")}
                      {r.employer.website && (
                        <a href={r.employer.website} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-1 text-primary hover:underline"><Globe className="size-3" />Website</a>
                      )}
                    </p>
                  </div>
                  <StatusBadge status={shownStatus} label={INVITE_STATUS_LABELS[shownStatus]} />
                </div>
                {r.job && <p className="text-sm"><span className="text-muted-foreground">Role:</span> <span className="font-medium">{r.job.title}</span> · {r.job.location}</p>}
                <blockquote className="border-l-2 border-gold pl-3 text-sm whitespace-pre-line">{r.message}</blockquote>
                <p className="text-xs text-muted-foreground">
                  Received {format(r.sentAt, "d MMM yyyy")}
                  {open && ` · expires in ${formatDistanceToNowStrict(r.expiresAt)}`}
                  {r.respondedAt && r.status !== "SENT" && ` · answered ${format(r.respondedAt, "d MMM yyyy")}`}
                </p>
                {open && <InviteResponse id={r.id} company={r.employer.companyName} profileComplete={complete} />}
                {r.status === "ACCEPTED" && <RevokeButton id={r.id} company={r.employer.companyName} />}
              </Card>
            )
          })}
        </div>
      )}
    </>
  )
}

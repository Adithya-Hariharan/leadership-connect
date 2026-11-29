import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { format } from "date-fns"
import { ArrowLeft, CircleAlert, CircleCheck, ExternalLink } from "lucide-react"
import { StatusBadge } from "@/components/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { db } from "@/lib/db"
import { COMPANY_SIZE_LABELS, EMPLOYER_STATUS_LABELS } from "@/lib/labels"
import { domainMatches } from "@/server/employers"
import { EmployerReview } from "./employer-review"

export const metadata: Metadata = { title: "Employer review" }

export default async function EmployerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const e = await db.employerProfile.findUnique({
    where: { id },
    include: { user: true, industry: true, _count: { select: { jobs: true, invites: true } } },
  })
  if (!e) notFound()
  const match = domainMatches(e.user.email, e.website)
  const gstOrCinKind = e.gstOrCin.length === 15 ? "GSTIN" : "CIN"

  return (
    <>
      <Link href="/admin/employers" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Employers
      </Link>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold md:text-3xl">{e.companyName}</h1>
        <StatusBadge status={e.status} label={EMPLOYER_STATUS_LABELS[e.status]} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader><CardTitle>Verification details</CardTitle></CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
              <div><dt className="text-muted-foreground">{gstOrCinKind}</dt><dd className="font-mono">{e.gstOrCin}</dd></div>
              <div>
                <dt className="text-muted-foreground">Website</dt>
                <dd>
                  {e.website ? (
                    <a href={e.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                      {e.website} <ExternalLink className="size-3" />
                    </a>
                  ) : "Not provided"}
                </dd>
              </div>
              <div><dt className="text-muted-foreground">Login email</dt><dd>{e.user.email}</dd></div>
              <div>
                <dt className="text-muted-foreground">Email domain check</dt>
                <dd className="flex items-center gap-1.5" data-testid="domain-check">
                  {match === null ? (
                    <span className="text-muted-foreground">No website to compare</span>
                  ) : match ? (
                    <><CircleCheck className="size-4 text-success" /> Matches website</>
                  ) : (
                    <><CircleAlert className="size-4 text-warning" /> Different from website</>
                  )}
                </dd>
              </div>
              <div><dt className="text-muted-foreground">Contact</dt><dd>{e.contactName} · {e.contactPhone}</dd></div>
              <div><dt className="text-muted-foreground">Industry · Size</dt><dd>{e.industry?.name ?? "—"} · {e.companySize ? COMPANY_SIZE_LABELS[e.companySize] : "—"}</dd></div>
              <div><dt className="text-muted-foreground">Registered</dt><dd>{format(e.createdAt, "d MMM yyyy")}</dd></div>
              <div><dt className="text-muted-foreground">Activity</dt><dd>{e._count.jobs} jobs · {e._count.invites} invitations</dd></div>
            </dl>
            <p className="mt-6 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
              Check the {gstOrCinKind} on the{" "}
              {gstOrCinKind === "GSTIN" ? (
                <a className="underline" href="https://services.gst.gov.in/services/searchtp" target="_blank" rel="noreferrer">GST portal</a>
              ) : (
                <a className="underline" href="https://www.mca.gov.in/content/mca/global/en/mca/master-data/MDS.html" target="_blank" rel="noreferrer">MCA master data</a>
              )}{" "}
              and confirm the legal name matches before approving.
            </p>
          </CardContent>
        </Card>
        <EmployerReview id={e.id} status={e.status} note={e.statusNote} inviteLimit={e.monthlyInviteLimit} />
      </div>
    </>
  )
}

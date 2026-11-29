import Link from "next/link"
import { format } from "date-fns"
import { Clock, Plus, Search, ShieldAlert } from "lucide-react"
import { PageHeader } from "@/components/app-shell"
import { Funnel, WeeklyBars } from "@/components/charts"
import { StatCard } from "@/components/stat-card"
import { StatusBadge } from "@/components/status-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { JOB_STATUS_LABELS } from "@/lib/labels"
import { currentEmployer } from "@/server/current"
import { employerStats } from "@/server/stats"

export default async function EmployerHome() {
  const { employer } = await currentEmployer()
  const approved = employer.status === "APPROVED"
  const s = approved ? await employerStats(employer.id) : null
  return (
    <>
      <PageHeader
        title={employer.companyName}
        description="Your hiring workspace."
        actions={
          approved && (
            <>
              <Link href="/employer/search" className={buttonVariants({ variant: "outline" })}><Search /> Find candidates</Link>
              <Link href="/employer/jobs/new" className={buttonVariants()}><Plus /> Post a job</Link>
            </>
          )
        }
      />
      {employer.status === "PENDING" && (
        <Alert data-testid="employer-pending">
          <Clock />
          <AlertTitle>Verification in progress</AlertTitle>
          <AlertDescription>
            Our team is checking your company details ({employer.gstOrCin}). You’ll get an email once approved. Until then
            you can’t post jobs or search candidates.
          </AlertDescription>
        </Alert>
      )}
      {(employer.status === "REJECTED" || employer.status === "SUSPENDED") && (
        <Alert variant="destructive" data-testid="employer-blocked">
          <ShieldAlert />
          <AlertTitle>{employer.status === "REJECTED" ? "Registration not approved" : "Account suspended"}</AlertTitle>
          <AlertDescription>
            {employer.statusNote ?? "Please contact the administrator for details."}
            {employer.status === "REJECTED" && (
              <Link href="/employer/company" className="mt-1 block font-medium underline">Update your details and resubmit</Link>
            )}
          </AlertDescription>
        </Alert>
      )}
      {s && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Jobs posted" value={s.tiles.jobsPosted} href="/employer/jobs" />
            <StatCard label="Live jobs" value={s.tiles.activeJobs} href="/employer/jobs?status=ACTIVE" />
            <StatCard label="Applicants" value={s.tiles.applicants} />
            <StatCard label="Awaiting review" value={s.tiles.newApplicants} hint="New applications not yet actioned" />
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader><CardTitle>Applications per week</CardTitle></CardHeader>
              <CardContent><WeeklyBars data={s.weekly} label="Applications" /></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Invitation status</CardTitle></CardHeader>
              <CardContent><Funnel steps={s.inviteFunnel} testId="employer-funnel" /></CardContent>
            </Card>
          </div>
          {s.jobs.length > 0 && (
            <Card className="mt-6 py-0">
              <CardHeader className="pt-5"><CardTitle>Your job postings</CardTitle></CardHeader>
              <Table data-testid="employer-job-stats">
                <TableHeader>
                  <TableRow>
                    <TableHead>Job</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden md:table-cell">Posted</TableHead>
                    <TableHead className="hidden md:table-cell">Valid until</TableHead>
                    <TableHead className="text-right">Applicants</TableHead>
                    <TableHead className="text-right">Shortlisted</TableHead>
                    <TableHead className="text-right">Selected</TableHead>
                    <TableHead className="hidden text-right sm:table-cell">Rejected</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {s.jobs.map((j) => (
                    <TableRow key={j.id}>
                      <TableCell className="font-medium"><Link href={`/employer/jobs/${j.id}`} className="hover:underline">{j.title}</Link></TableCell>
                      <TableCell><StatusBadge status={j.status} label={JOB_STATUS_LABELS[j.status]} /></TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">{j.publishedAt ? format(j.publishedAt, "d MMM yyyy") : "—"}</TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">{j.expiresAt ? format(j.expiresAt, "d MMM yyyy") : "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{j.applicants}</TableCell>
                      <TableCell className="text-right tabular-nums">{j.shortlisted}</TableCell>
                      <TableCell className="text-right tabular-nums">{j.selected}</TableCell>
                      <TableCell className="hidden text-right tabular-nums sm:table-cell">{j.rejected}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </>
      )}
    </>
  )
}

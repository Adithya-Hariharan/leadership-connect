import Link from "next/link"
import { PageHeader } from "@/components/app-shell"
import { Funnel, WeeklyBars } from "@/components/charts"
import { StatCard } from "@/components/stat-card"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { adminStats } from "@/server/stats"

export default async function AdminHome() {
  const s = await adminStats()
  return (
    <>
      <PageHeader
        title="Admin overview"
        description="Platform-wide activity at a glance."
        actions={<Link href="/admin/activity" className={buttonVariants({ variant: "outline" })}>Employer-wise report</Link>}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Candidates" value={s.tiles.candidates} href="/admin/users?role=CANDIDATE" />
        <StatCard label="Verified employers" value={s.tiles.employers} href="/admin/employers?status=APPROVED" />
        <StatCard label="Pending approvals" value={s.tiles.pending} href="/admin/employers?status=PENDING" hint={s.tiles.pending ? "Review now" : "All caught up"} />
        <StatCard label="Live jobs" value={s.tiles.activeJobs} href="/admin/jobs?status=ACTIVE" hint={`${s.tiles.expiredJobs} expired`} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Applications per week</CardTitle>
            <CardDescription>Last 8 weeks, all employers</CardDescription>
          </CardHeader>
          <CardContent><WeeklyBars data={s.weekly} label="Applications" testId="admin-weekly" /></CardContent>
        </Card>
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader><CardTitle>Invitation funnel</CardTitle></CardHeader>
            <CardContent><Funnel steps={s.inviteFunnel} testId="admin-invite-funnel" /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Hiring funnel</CardTitle></CardHeader>
            <CardContent><Funnel steps={s.hiringFunnel} testId="admin-hiring-funnel" /></CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}

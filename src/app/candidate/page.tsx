import Link from "next/link"
import { ArrowRight, EyeOff } from "lucide-react"
import { PageHeader } from "@/components/app-shell"
import { WeeklyBars } from "@/components/charts"
import { StatCard } from "@/components/stat-card"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { VISIBILITY_LABELS } from "@/lib/labels"
import { currentCandidate } from "@/server/current"
import { profileStatus } from "@/server/profile"
import { candidateStats } from "@/server/stats"

export default async function CandidateHome() {
  const { user, candidate } = await currentCandidate()
  const [{ profile, percent, missing }, s] = await Promise.all([profileStatus(user.id), candidateStats(candidate.id)])
  return (
    <>
      <PageHeader
        title={`Hello, ${profile.fullName.split(" ")[0]}`}
        description="Your confidential leadership profile and applications."
        actions={<Link href="/candidate/jobs" className={buttonVariants()}>Browse open roles</Link>}
      />
      {missing.length > 0 && (
        <Card className="mb-6 border-gold/50 bg-gold/5" data-testid="profile-nudge">
          <CardContent className="flex flex-wrap items-center gap-4">
            <div className="min-w-56 flex-1">
              <p className="font-semibold">Your profile is {percent}% complete</p>
              <p className="text-sm text-muted-foreground">
                Still needed: {missing.slice(0, 3).map((m) => m.label.toLowerCase()).join(", ")}
                {missing.length > 3 && ` and ${missing.length - 3} more`}.
              </p>
              <Progress value={percent} className="mt-3 max-w-sm" aria-label="Profile completeness" />
            </div>
            <Link href="/candidate/profile" className={buttonVariants()}>
              Complete profile <ArrowRight />
            </Link>
          </CardContent>
        </Card>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Jobs applied" value={s.tiles.applied} href="/candidate/applications" />
        <StatCard label="Shortlisted" value={s.tiles.shortlisted} hint={`${s.tiles.selected} selected · ${s.tiles.rejected} not selected`} href="/candidate/applications?status=SHORTLISTED" />
        <StatCard label="Invitations" value={s.tiles.invitesReceived} hint={s.tiles.invitesPending ? `${s.tiles.invitesPending} awaiting your reply` : "None pending"} href="/candidate/invitations" />
        <StatCard
          label="Visibility"
          value={<span className="flex items-center gap-2 text-xl">{profile.visibility === "HIDDEN" && <EyeOff className="size-5" />}{VISIBILITY_LABELS[profile.visibility]}</span>}
          hint={`${percent}% profile strength`}
          href="/candidate/profile#privacy"
        />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Your applications per week</CardTitle></CardHeader>
          <CardContent><WeeklyBars data={s.weekly} label="Applications" /></CardContent>
        </Card>
        <Card className="py-0 lg:col-span-3">
          <CardHeader className="pt-5"><CardTitle>By employer</CardTitle></CardHeader>
          {s.employers.length === 0 ? (
            <CardContent className="pb-5 text-sm text-muted-foreground">No applications or invitations yet.</CardContent>
          ) : (
            <Table data-testid="candidate-employer-stats">
              <TableHeader>
                <TableRow>
                  <TableHead>Employer</TableHead>
                  <TableHead className="text-right">Applied</TableHead>
                  <TableHead className="text-right">Shortlisted</TableHead>
                  <TableHead className="text-right">Selected</TableHead>
                  <TableHead className="text-right">Invites</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {s.employers.map((e) => (
                  <TableRow key={e.company}>
                    <TableCell className="font-medium">{e.company}</TableCell>
                    <TableCell className="text-right tabular-nums">{e.applications}</TableCell>
                    <TableCell className="text-right tabular-nums">{e.shortlisted}</TableCell>
                    <TableCell className="text-right tabular-nums">{e.selected}</TableCell>
                    <TableCell className="text-right tabular-nums">{e.invites ? `${e.accepted}/${e.invites} accepted` : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>
    </>
  )
}

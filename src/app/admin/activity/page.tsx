import type { Metadata } from "next"
import Link from "next/link"
import { format } from "date-fns"
import { PageHeader } from "@/components/app-shell"
import { ListToolbar } from "@/components/list-toolbar"
import { EmptyState } from "@/components/stat-card"
import { StatusBadge } from "@/components/status-badge"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { employerActivity } from "@/server/stats"

export const metadata: Metadata = { title: "Employer activity" }

const COLS = [
  ["jobsPosted", "Jobs posted"],
  ["activeJobs", "Live"],
  ["applicants", "Applicants"],
  ["invitesSent", "Invites sent"],
  ["invitesAccepted", "Accepted"],
  ["shortlisted", "Shortlisted"],
  ["selected", "Selected"],
  ["rejected", "Rejected"],
] as const

export default async function EmployerActivity({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams
  const rows = await employerActivity(q)
  return (
    <>
      <PageHeader title="Employer-wise activity" description="Postings, invitations and hiring outcomes for every verified employer." />
      <ListToolbar placeholder="Search company" />
      {rows.length === 0 ? (
        <EmptyState title="No employers found" />
      ) : (
        <Card className="py-0">
          <Table data-testid="activity-table">
            <TableHeader>
              <TableRow>
                <TableHead>Employer</TableHead>
                <TableHead className="hidden md:table-cell">Last posted</TableHead>
                {COLS.map(([, label]) => <TableHead key={label} className="text-right">{label}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">
                    <Link href={`/admin/employers/${r.id}`} className="hover:underline">{r.companyName}</Link>
                    {r.status === "SUSPENDED" && <StatusBadge status="SUSPENDED" label="Suspended" className="ml-2" />}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">{r.lastPosted ? format(r.lastPosted, "d MMM yyyy") : "—"}</TableCell>
                  {COLS.map(([key]) => <TableCell key={key} className="text-right tabular-nums">{r[key]}</TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </>
  )
}

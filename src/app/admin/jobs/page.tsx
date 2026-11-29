import type { Metadata } from "next"
import Link from "next/link"
import { format } from "date-fns"
import { PageHeader } from "@/components/app-shell"
import { expiryText } from "@/components/job-meta"
import { ListToolbar } from "@/components/list-toolbar"
import { Pagination } from "@/components/pagination"
import { EmptyState } from "@/components/stat-card"
import { StatusBadge } from "@/components/status-badge"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { JOB_STATUS_LABELS } from "@/lib/labels"
import { listAllJobs } from "@/server/jobs"

export const metadata: Metadata = { title: "All jobs" }

type SP = { q?: string; status?: string; page?: string }

export default async function AdminJobs({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const page = Number(sp.page) || 1
  const { rows, total, pages } = await listAllJobs({ ...sp, page })
  return (
    <>
      <PageHeader title="All jobs" description="Every posting across employers. Reactivate expired jobs, edit details or remove postings." />
      <ListToolbar
        placeholder="Search job title or company"
        filters={[{ param: "status", label: "All statuses", options: Object.entries(JOB_STATUS_LABELS).map(([value, label]) => ({ value, label })) }]}
      />
      {rows.length === 0 ? (
        <EmptyState title="No jobs found" />
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Job</TableHead>
                <TableHead className="hidden md:table-cell">Employer</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden lg:table-cell">Posted</TableHead>
                <TableHead className="hidden lg:table-cell">Validity</TableHead>
                <TableHead className="text-right">Applicants</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((j) => (
                <TableRow key={j.id} className="relative">
                  <TableCell className="font-medium">
                    <Link href={`/admin/jobs/${j.id}`} className="after:absolute after:inset-0 hover:underline">{j.title}</Link>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">{j.employer.companyName}</TableCell>
                  <TableCell><StatusBadge status={j.status} label={JOB_STATUS_LABELS[j.status]} /></TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">{j.publishedAt ? format(j.publishedAt, "d MMM yyyy") : "—"}</TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">{expiryText(j.expiresAt) ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{j._count.applications}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      <Pagination page={page} pages={pages} total={total} searchParams={sp} basePath="/admin/jobs" />
    </>
  )
}

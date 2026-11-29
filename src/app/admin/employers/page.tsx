import type { Metadata } from "next"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import { PageHeader } from "@/components/app-shell"
import { ListToolbar } from "@/components/list-toolbar"
import { Pagination } from "@/components/pagination"
import { EmptyState } from "@/components/stat-card"
import { StatusBadge } from "@/components/status-badge"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EMPLOYER_STATUS_LABELS } from "@/lib/labels"
import { listEmployers } from "@/server/employers"

export const metadata: Metadata = { title: "Employers" }

type SP = { q?: string; status?: string; page?: string }

export default async function EmployersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const page = Number(sp.page) || 1
  const { rows, total, pages } = await listEmployers({ ...sp, page })
  return (
    <>
      <PageHeader title="Employers" description="Verify companies before they can search candidates or post jobs. Pending reviews are listed first." />
      <ListToolbar
        placeholder="Search company, GSTIN/CIN or email"
        filters={[{ param: "status", label: "All statuses", options: Object.entries(EMPLOYER_STATUS_LABELS).map(([value, label]) => ({ value, label })) }]}
      />
      {rows.length === 0 ? (
        <EmptyState title="No employers found" />
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Company</TableHead>
                <TableHead className="hidden md:table-cell">GSTIN / CIN</TableHead>
                <TableHead className="hidden lg:table-cell">Email</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden sm:table-cell">Registered</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((e) => (
                <TableRow key={e.id} className="relative">
                  <TableCell className="font-medium">
                    <Link href={`/admin/employers/${e.id}`} className="after:absolute after:inset-0 hover:underline">{e.companyName}</Link>
                  </TableCell>
                  <TableCell className="hidden font-mono text-xs text-muted-foreground md:table-cell">{e.gstOrCin}</TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">{e.user.email}</TableCell>
                  <TableCell><StatusBadge status={e.status} label={EMPLOYER_STATUS_LABELS[e.status]} /></TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">{formatDistanceToNow(e.createdAt, { addSuffix: true })}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      <Pagination page={page} pages={pages} total={total} searchParams={sp} basePath="/admin/employers" />
    </>
  )
}

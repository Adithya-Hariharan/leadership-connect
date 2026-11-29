import type { Metadata } from "next"
import Link from "next/link"
import { format } from "date-fns"
import { UserPlus } from "lucide-react"
import { PageHeader } from "@/components/app-shell"
import { ListToolbar } from "@/components/list-toolbar"
import { Pagination } from "@/components/pagination"
import { EmptyState } from "@/components/stat-card"
import { StatusBadge } from "@/components/status-badge"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ROLE_LABEL } from "@/lib/nav"
import { listUsers } from "@/server/users-admin"

export const metadata: Metadata = { title: "Users" }

type SP = { q?: string; role?: string; status?: string; page?: string }

export default async function UsersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const page = Number(sp.page) || 1
  const { rows, total, pages } = await listUsers({ ...sp, page })
  return (
    <>
      <PageHeader
        title="Users"
        description="Create, edit, deactivate or remove any account, and reset passwords."
        actions={
          <Link href="/admin/users/new" className={buttonVariants()}>
            <UserPlus /> New user
          </Link>
        }
      />
      <ListToolbar
        placeholder="Search name, company, user ID or email"
        filters={[
          { param: "role", label: "All roles", options: [{ value: "CANDIDATE", label: "Candidates" }, { value: "EMPLOYER", label: "Employers" }, { value: "ADMIN", label: "Admins" }] },
          { param: "status", label: "Any status", options: [{ value: "active", label: "Active" }, { value: "inactive", label: "Deactivated" }] },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState title="No users match" body="Try a different search or clear the filters." />
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>User ID</TableHead>
                <TableHead className="hidden md:table-cell">Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden lg:table-cell">Joined</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((u) => (
                <TableRow key={u.id} className="relative">
                  <TableCell className="font-medium">
                    <Link href={`/admin/users/${u.id}`} className="after:absolute after:inset-0 hover:underline">
                      {u.candidate?.fullName ?? u.employer?.companyName ?? "Administrator"}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{u.username}</TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">{u.email}</TableCell>
                  <TableCell>{ROLE_LABEL[u.role]}</TableCell>
                  <TableCell>
                    {u.isActive ? <StatusBadge status="ACTIVE" label="Active" /> : <StatusBadge status="INACTIVE" label="Deactivated" />}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">{format(u.createdAt, "d MMM yyyy")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      <Pagination page={page} pages={pages} total={total} searchParams={sp} basePath="/admin/users" />
    </>
  )
}

import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { format } from "date-fns"
import { ArrowLeft } from "lucide-react"
import { requireUser } from "@/auth"
import { StatusBadge } from "@/components/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { db } from "@/lib/db"
import { EMPLOYER_STATUS_LABELS } from "@/lib/labels"
import { ROLE_LABEL } from "@/lib/nav"
import { UserActions } from "./user-actions"

export const metadata: Metadata = { title: "User" }

export default async function UserDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const [{ id }, { created }, me] = await Promise.all([params, searchParams, requireUser("ADMIN")])
  const user = await db.user.findUnique({
    where: { id },
    include: { candidate: true, employer: true },
  })
  if (!user) notFound()
  const name = user.candidate?.fullName ?? user.employer?.companyName ?? "Administrator"
  const audit = await db.auditLog.findMany({
    where: { targetType: "User", targetId: id },
    orderBy: { createdAt: "desc" },
    take: 8,
    include: { actor: { select: { username: true } } },
  })

  return (
    <>
      <Link href="/admin/users" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Users
      </Link>
      {created && (
        <p className="mb-4 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm" role="status">
          User created. Share the temporary password with them securely.
        </p>
      )}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold md:text-3xl">{name}</h1>
        <StatusBadge status={user.isActive ? "ACTIVE" : "INACTIVE"} label={user.isActive ? "Active" : "Deactivated"} />
        {user.employer && <StatusBadge status={user.employer.status} label={EMPLOYER_STATUS_LABELS[user.employer.status]} />}
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <UserActions
          user={{ id: user.id, username: user.username, email: user.email, isActive: user.isActive }}
          isSelf={user.id === me.id}
        />
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader><CardTitle>Account</CardTitle></CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Role</dt><dd>{ROLE_LABEL[user.role]}</dd>
                <dt className="text-muted-foreground">Joined</dt><dd>{format(user.createdAt, "d MMM yyyy")}</dd>
                <dt className="text-muted-foreground">Last login</dt><dd>{user.lastLoginAt ? format(user.lastLoginAt, "d MMM yyyy, HH:mm") : "Never"}</dd>
                <dt className="text-muted-foreground">Consent</dt><dd>{user.consentAt ? format(user.consentAt, "d MMM yyyy") : "Not recorded"}</dd>
                {user.employer && (
                  <>
                    <dt className="text-muted-foreground">GSTIN/CIN</dt><dd>{user.employer.gstOrCin}</dd>
                    <dt className="text-muted-foreground">Contact</dt><dd>{user.employer.contactName}, {user.employer.contactPhone}</dd>
                  </>
                )}
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Recent admin activity</CardTitle></CardHeader>
            <CardContent>
              {audit.length === 0 ? (
                <p className="text-sm text-muted-foreground">No admin changes yet.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {audit.map((a) => (
                    <li key={a.id} className="flex justify-between gap-2">
                      <span>{a.action.replaceAll("_", " ").toLowerCase()} · {a.actor?.username ?? "system"}</span>
                      <span className="text-muted-foreground">{format(a.createdAt, "d MMM")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}

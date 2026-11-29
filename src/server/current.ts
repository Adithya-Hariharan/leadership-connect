import "server-only"
import { redirect } from "next/navigation"
import { requireUser } from "@/auth"
import { db } from "@/lib/db"

export async function currentEmployer() {
  const user = await requireUser("EMPLOYER")
  const employer = await db.employerProfile.findUnique({ where: { userId: user.id } })
  if (!employer) redirect("/login")
  return { user, employer }
}

/** Employers must be APPROVED to post jobs or search candidates. */
export async function approvedEmployer() {
  const ctx = await currentEmployer()
  if (ctx.employer.status !== "APPROVED") redirect("/employer")
  return ctx
}

export async function currentCandidate() {
  const user = await requireUser("CANDIDATE")
  const candidate = await db.candidateProfile.findUnique({ where: { userId: user.id } })
  if (!candidate) redirect("/login")
  return { user, candidate }
}

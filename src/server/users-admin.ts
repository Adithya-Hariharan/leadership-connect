import { Prisma, type Role } from "@prisma/client"
import { db } from "@/lib/db"
import {
  type ActionResult,
  adminCreateUserSchema,
  adminUpdateUserSchema,
  passwordSchema,
  zodFail,
} from "@/lib/validation"
import { audit } from "@/server/audit"
import { appUrl, sendEmail } from "@/server/mailer"
import { hashPassword } from "@/server/password"
import { issueResetLink } from "@/server/recovery"

export const PAGE_SIZE = 20

export async function listUsers({ q, role, status, page = 1 }: { q?: string; role?: string; status?: string; page?: number }) {
  const term = q?.trim()
  const where: Prisma.UserWhereInput = {
    ...(role && ["ADMIN", "EMPLOYER", "CANDIDATE"].includes(role) ? { role: role as Role } : {}),
    ...(status === "active" ? { isActive: true } : status === "inactive" ? { isActive: false } : {}),
    ...(term
      ? {
          OR: [
            { username: { contains: term, mode: "insensitive" } },
            { email: { contains: term, mode: "insensitive" } },
            { candidate: { fullName: { contains: term, mode: "insensitive" } } },
            { employer: { companyName: { contains: term, mode: "insensitive" } } },
          ],
        }
      : {}),
  }
  const [rows, total] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (Math.max(page, 1) - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true, username: true, email: true, role: true, isActive: true, createdAt: true, lastLoginAt: true,
        candidate: { select: { fullName: true } },
        employer: { select: { companyName: true, status: true } },
      },
    }),
    db.user.count({ where }),
  ])
  return { rows, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) }
}

function clashResult(e: unknown): ActionResult | null {
  if (!(e instanceof Prisma.PrismaClientKnownRequestError) || e.code !== "P2002") return null
  const target = String((e.meta?.target as string[] | undefined)?.join(",") ?? "")
  return {
    ok: false,
    error: "User ID or email already in use",
    fieldErrors: target.includes("email") ? { email: ["Already in use"] } : { username: ["Already in use"] },
  }
}

export async function adminCreateUser(actorId: string, input: unknown): Promise<ActionResult<{ userId: string }>> {
  const parsed = adminCreateUserSchema.safeParse(input)
  if (!parsed.success) return zodFail(parsed.error)
  const v = parsed.data
  const base = { username: v.username, email: v.email, passwordHash: await hashPassword(v.password), role: v.role }
  try {
    const user = await db.user.create({
      data:
        v.role === "CANDIDATE"
          ? { ...base, candidate: { create: { fullName: v.fullName } } }
          : v.role === "EMPLOYER"
            ? {
                ...base,
                // Admin-created companies are trusted, so they start approved
                employer: {
                  create: {
                    companyName: v.companyName, contactName: v.contactName, contactPhone: v.contactPhone,
                    gstOrCin: v.gstOrCin, status: "APPROVED", approvedAt: new Date(),
                  },
                },
              }
            : base,
    })
    await audit(actorId, "USER_CREATED", "User", user.id, { role: v.role })
    await sendEmail({
      to: v.email,
      subject: "An account has been created for you",
      heading: "Welcome to Leadership Connect",
      body: [`An administrator created an account for you. Your user ID is ${v.username}.`, "Your administrator will share your temporary password. Please change it after signing in by using “Forgot password”."],
      cta: { label: "Sign in", url: appUrl("/login") },
    })
    return { ok: true, message: "User created", data: { userId: user.id } }
  } catch (e) {
    const clash = clashResult(e)
    if (clash) return clash as ActionResult<never>
    throw e
  }
}

export async function adminUpdateUser(actorId: string, userId: string, input: unknown): Promise<ActionResult> {
  const parsed = adminUpdateUserSchema.safeParse(input)
  if (!parsed.success) return zodFail(parsed.error)
  if (userId === actorId && !parsed.data.isActive) return { ok: false, error: "You can’t deactivate your own account" }
  try {
    await db.user.update({ where: { id: userId }, data: parsed.data })
  } catch (e) {
    const clash = clashResult(e)
    if (clash) return clash
    throw e
  }
  await audit(actorId, "USER_UPDATED", "User", userId, parsed.data)
  return { ok: true, message: "User updated" }
}

export async function adminSetPassword(actorId: string, userId: string, password: unknown): Promise<ActionResult> {
  const parsed = passwordSchema.safeParse(password)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message, fieldErrors: { password: [parsed.error.issues[0].message] } }
  await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(parsed.data) } })
  await audit(actorId, "USER_UPDATED", "User", userId, { passwordReset: true })
  return { ok: true, message: "Password changed" }
}

export async function adminSendResetLink(actorId: string, userId: string): Promise<ActionResult> {
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) return { ok: false, error: "User not found" }
  await issueResetLink(user.id, user.email)
  await audit(actorId, "USER_UPDATED", "User", userId, { resetLinkSent: true })
  return { ok: true, message: `Reset link sent to ${user.email}` }
}

export async function adminDeleteUser(actorId: string, userId: string): Promise<ActionResult> {
  if (userId === actorId) return { ok: false, error: "You can’t delete your own account" }
  const user = await db.user.findUnique({ where: { id: userId }, select: { username: true, role: true } })
  if (!user) return { ok: false, error: "User not found" }
  await db.user.delete({ where: { id: userId } }) // cascades to profile, education, experience, applications
  await audit(actorId, "USER_DELETED", "User", userId, user)
  return { ok: true, message: `Deleted ${user.username}` }
}

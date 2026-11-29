import { db } from "@/lib/db"
import { type ActionResult, forgotSchema, resetPasswordSchema, zodFail } from "@/lib/validation"
import { appUrl, sendEmail } from "@/server/mailer"
import { createToken, hashPassword, hashToken } from "@/server/password"

const RESET_TTL_MS = 60 * 60 * 1000 // 1 hour

// Responses never reveal whether an account exists.
const GENERIC = "If an account matches, we’ve sent an email with instructions."

export async function requestPasswordReset(input: unknown): Promise<ActionResult> {
  const identifier = String((input as { identifier?: unknown })?.identifier ?? "").trim().toLowerCase()
  if (!identifier) return { ok: false, error: "Enter your user ID or email", fieldErrors: { identifier: ["Enter your user ID or email"] } }
  const user = await db.user.findFirst({ where: { OR: [{ email: identifier }, { username: identifier }], isActive: true } })
  if (user) await issueResetLink(user.id, user.email)
  return { ok: true, message: GENERIC }
}

/** Also used by admins to trigger a reset for any user. */
export async function issueResetLink(userId: string, email: string) {
  const { token, tokenHash } = createToken()
  await db.$transaction([
    // Older unused links stop working once a new one is issued
    db.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } }),
    db.passwordResetToken.create({ data: { userId, tokenHash, expiresAt: new Date(Date.now() + RESET_TTL_MS) } }),
  ])
  await sendEmail({
    to: email,
    subject: "Reset your Leadership Connect password",
    heading: "Reset your password",
    body: ["Use the button below to choose a new password. The link expires in 1 hour and can be used once.", "If you didn’t ask for this, you can ignore this email."],
    cta: { label: "Choose a new password", url: appUrl(`/reset?token=${token}`) },
  })
}

export async function sendForgottenUserId(input: unknown): Promise<ActionResult> {
  const parsed = forgotSchema.safeParse(input)
  if (!parsed.success) return zodFail(parsed.error)
  const user = await db.user.findUnique({ where: { email: parsed.data.email } })
  if (user?.isActive) {
    await sendEmail({
      to: user.email,
      subject: "Your Leadership Connect user ID",
      heading: "Here’s your user ID",
      body: [`Your user ID is: ${user.username}`, "You can sign in with either your user ID or this email address."],
      cta: { label: "Sign in", url: appUrl("/login") },
    })
  }
  return { ok: true, message: GENERIC }
}

export async function resetPassword(input: unknown): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input)
  if (!parsed.success) return zodFail(parsed.error)
  const record = await db.passwordResetToken.findUnique({ where: { tokenHash: hashToken(parsed.data.token) } })
  if (!record || record.usedAt || record.expiresAt < new Date())
    return { ok: false, error: "This reset link is invalid or has expired. Request a new one." }
  await db.$transaction([
    db.user.update({ where: { id: record.userId }, data: { passwordHash: await hashPassword(parsed.data.password) } }),
    db.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
  ])
  return { ok: true, message: "Password updated" }
}

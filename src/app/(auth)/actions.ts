"use server"

import { AuthError } from "next-auth"
import { redirect } from "next/navigation"
import { signIn } from "@/auth"
import { homeFor } from "@/auth.config"
import { db } from "@/lib/db"
import { type ActionResult, loginSchema, zodFail } from "@/lib/validation"
import { registerCandidate, registerEmployer } from "@/server/accounts"
import { requestPasswordReset, resetPassword, sendForgottenUserId } from "@/server/recovery"

export async function forgotPasswordAction(input: unknown) {
  return requestPasswordReset(input)
}

export async function forgotUserIdAction(input: unknown) {
  return sendForgottenUserId(input)
}

export async function resetPasswordAction(input: unknown): Promise<ActionResult> {
  const result = await resetPassword(input)
  if (!result.ok) return result
  redirect("/login?reset=1")
}

async function signInOrError(identifier: string, password: string): Promise<ActionResult | null> {
  try {
    await signIn("credentials", { identifier, password, redirect: false })
    return null
  } catch (e) {
    if (e instanceof AuthError) {
      const code = (e as AuthError & { code?: string }).code
      return {
        ok: false,
        error: code === "inactive" ? "This account has been deactivated. Contact the administrator." : "Invalid user ID/email or password",
      }
    }
    throw e
  }
}

export async function loginAction(input: unknown, callbackUrl?: string): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input)
  if (!parsed.success) return zodFail(parsed.error)
  const identifier = parsed.data.identifier.toLowerCase()
  const failed = await signInOrError(identifier, parsed.data.password)
  if (failed) return failed
  const user = await db.user.findFirstOrThrow({
    where: { OR: [{ email: identifier }, { username: identifier }] },
    select: { role: true },
  })
  const home = homeFor(user.role)
  // Only honour same-site callbacks inside the user's own area
  const safe = callbackUrl?.startsWith(home) && !callbackUrl.startsWith("//") ? callbackUrl : home
  redirect(safe)
}

export async function signupCandidateAction(input: unknown): Promise<ActionResult> {
  const result = await registerCandidate(input)
  if (!result.ok) return result
  const { username, password } = input as { username: string; password: string }
  const failed = await signInOrError(username.trim().toLowerCase(), password)
  if (failed) return failed
  redirect("/candidate")
}

export async function signupEmployerAction(input: unknown): Promise<ActionResult> {
  const result = await registerEmployer(input)
  if (!result.ok) return result
  const { username, password } = input as { username: string; password: string }
  const failed = await signInOrError(username.trim().toLowerCase(), password)
  if (failed) return failed
  redirect("/employer")
}

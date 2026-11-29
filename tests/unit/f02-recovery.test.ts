import { afterAll, describe, expect, it } from "vitest"
import { db } from "@/lib/db"
import { registerCandidate } from "@/server/accounts"
import { verifyPassword } from "@/server/password"
import { requestPasswordReset, resetPassword, sendForgottenUserId } from "@/server/recovery"
import { uid } from "../helpers/db"
import { lastEmail, resetTokenFrom } from "../helpers/mail"

afterAll(() => db.$disconnect())

async function newUser() {
  const s = uid()
  const input = { fullName: "Reset Me", username: `reset${s}`, email: `reset${s}@example.com`, password: "Original1", consent: true }
  await registerCandidate(input)
  return input
}

describe("F2 · forgot password", () => {
  it("emails a single-use link; only the hash of the token is stored", async () => {
    const u = await newUser()
    expect((await requestPasswordReset({ identifier: u.username })).ok).toBe(true)
    const mail = await lastEmail(db, u.email, "Reset")
    const token = resetTokenFrom(mail!.text)
    const user = await db.user.findUniqueOrThrow({ where: { username: u.username } })
    const stored = await db.passwordResetToken.findFirstOrThrow({ where: { userId: user.id, usedAt: null } })
    expect(stored.tokenHash).not.toBe(token)

    const res = await resetPassword({ token, password: "Changed22", confirm: "Changed22" })
    expect(res.ok).toBe(true)
    const updated = await db.user.findUniqueOrThrow({ where: { id: user.id } })
    expect(await verifyPassword("Changed22", updated.passwordHash)).toBe(true)

    const reuse = await resetPassword({ token, password: "Another33", confirm: "Another33" })
    expect(reuse.ok).toBe(false)
  })

  it("works with the email address too, and a newer link invalidates the older one", async () => {
    const u = await newUser()
    await requestPasswordReset({ identifier: u.email })
    const first = resetTokenFrom((await lastEmail(db, u.email, "Reset"))!.text)
    await requestPasswordReset({ identifier: u.email })
    const second = resetTokenFrom((await lastEmail(db, u.email, "Reset"))!.text)
    expect(first).not.toBe(second)
    expect((await resetPassword({ token: first, password: "Changed22", confirm: "Changed22" })).ok).toBe(false)
    expect((await resetPassword({ token: second, password: "Changed22", confirm: "Changed22" })).ok).toBe(true)
  })

  it("rejects expired links and mismatched confirmation", async () => {
    const u = await newUser()
    await requestPasswordReset({ identifier: u.username })
    const token = resetTokenFrom((await lastEmail(db, u.email, "Reset"))!.text)
    const mismatch = await resetPassword({ token, password: "Changed22", confirm: "Different22" })
    expect(mismatch.ok).toBe(false)
    if (!mismatch.ok) expect(mismatch.fieldErrors?.confirm?.[0]).toMatch(/do not match/)
    const user = await db.user.findUniqueOrThrow({ where: { username: u.username } })
    await db.passwordResetToken.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(Date.now() - 1000) } })
    expect((await resetPassword({ token, password: "Changed22", confirm: "Changed22" })).ok).toBe(false)
  })

  it("gives the same answer for unknown accounts and sends nothing", async () => {
    const before = await db.emailOutbox.count()
    const res = await requestPasswordReset({ identifier: "nobody-here" })
    expect(res).toEqual({ ok: true, message: expect.stringContaining("If an account matches") })
    expect(await db.emailOutbox.count()).toBe(before)
  })
})

describe("F2 · forgot user ID", () => {
  it("emails the user ID to the registered address", async () => {
    const u = await newUser()
    expect((await sendForgottenUserId({ email: u.email.toUpperCase() })).ok).toBe(true)
    expect((await lastEmail(db, u.email, "user ID"))!.text).toContain(u.username)
  })

  it("does not reveal unknown emails", async () => {
    const res = await sendForgottenUserId({ email: "ghost@example.com" })
    expect(res.ok).toBe(true)
    expect(await lastEmail(db, "ghost@example.com")).toBeNull()
  })
})

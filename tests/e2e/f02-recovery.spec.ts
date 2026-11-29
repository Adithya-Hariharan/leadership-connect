import { expect, test } from "@playwright/test"
import { PrismaClient } from "@prisma/client"
import { lastEmail, resetTokenFrom } from "../helpers/mail"
import { login, logout, signupCandidate } from "./helpers"

const db = new PrismaClient()
test.afterAll(() => db.$disconnect())

test.describe("F2 · account recovery", () => {
  test("reset password via emailed link, then sign in with the new password", async ({ page }) => {
    const c = await signupCandidate(page)
    await logout(page)

    await page.getByRole("link", { name: "Forgot user ID or password?" }).click()
    await page.getByLabel("User ID or email").fill(c.username)
    await page.getByRole("button", { name: "Send reset link" }).click()
    await expect(page.getByRole("status")).toContainText("If an account matches")

    const token = resetTokenFrom((await lastEmail(db, c.email, "Reset"))!.text)
    await page.goto(`/reset?token=${token}`)
    await page.getByLabel("New password").fill("BrandNew99")
    await page.getByLabel("Confirm password").fill("BrandNew99")
    await page.getByRole("button", { name: "Update password" }).click()
    await expect(page).toHaveURL(/\/login\?reset=1/)
    await expect(page.getByRole("status")).toContainText("password has been reset")

    await login(page, c.username, "BrandNew99")
    await expect(page).toHaveURL(/\/candidate/)
  })

  test("a used link shows a clear error", async ({ page }) => {
    const c = await signupCandidate(page)
    await logout(page)
    await page.goto("/forgot")
    await page.getByLabel("User ID or email").fill(c.email)
    await page.getByRole("button", { name: "Send reset link" }).click()
    await expect(page.getByRole("status")).toBeVisible()
    const token = resetTokenFrom((await lastEmail(db, c.email, "Reset"))!.text)
    await db.passwordResetToken.updateMany({ where: { usedAt: null, user: { email: c.email } }, data: { usedAt: new Date() } })
    await page.goto(`/reset?token=${token}`)
    await page.getByLabel("New password").fill("BrandNew99")
    await page.getByLabel("Confirm password").fill("BrandNew99")
    await page.getByRole("button", { name: "Update password" }).click()
    await expect(page.getByText("invalid or has expired")).toBeVisible()
  })

  test("forgot user ID emails the user ID", async ({ page }) => {
    const c = await signupCandidate(page)
    await logout(page)
    await page.goto("/forgot")
    await page.getByRole("tab", { name: "Forgot user ID" }).click()
    await page.getByLabel("Registered email").fill(c.email)
    await page.getByRole("button", { name: "Email my user ID" }).click()
    await expect(page.getByRole("status")).toContainText("If an account matches")
    expect((await lastEmail(db, c.email, "user ID"))!.text).toContain(c.username)
  })
})

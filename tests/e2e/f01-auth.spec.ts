import { expect, test } from "@playwright/test"
import { PASSWORD, login, logout, signupCandidate, signupEmployer } from "./helpers"

test.describe("F1 · accounts, login and role guards", () => {
  test("landing page explains the product and links to signup", async ({ page }) => {
    await page.goto("/")
    await expect(page.getByRole("heading", { level: 1 })).toContainText("meet on trust")
    await page.getByRole("link", { name: "I’m a candidate" }).click()
    await expect(page).toHaveURL(/\/signup\/candidate/)
  })

  test("candidate can sign up, sign out and sign back in with user ID or email", async ({ page }) => {
    const c = await signupCandidate(page)
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Hello, Test")
    await logout(page)
    await login(page, c.username)
    await expect(page).toHaveURL(/\/candidate/)
    await logout(page)
    await login(page, c.email)
    await expect(page).toHaveURL(/\/candidate/)
  })

  test("signup shows validation errors and requires consent", async ({ page }) => {
    await page.goto("/signup/candidate")
    await page.getByRole("button", { name: "Create account" }).click()
    await expect(page.getByText("Enter your full name")).toBeVisible()
    await expect(page.getByText("You must accept the terms")).toBeVisible()
  })

  test("duplicate user ID is rejected", async ({ page }) => {
    await page.goto("/signup/candidate")
    await page.getByLabel("Full name").fill("Copy Cat")
    await page.getByLabel("User ID").fill("rahul")
    await page.getByLabel("Email").fill("copycat@example.com")
    await page.getByLabel("Password").fill(PASSWORD)
    await page.getByRole("checkbox", { name: /I agree/ }).click()
    await page.getByRole("button", { name: "Create account" }).click()
    await expect(page.getByText("This user ID is taken")).toBeVisible()
  })

  test("wrong password shows an error", async ({ page }) => {
    await page.goto("/login")
    await page.getByLabel("User ID or email").fill("rahul")
    await page.getByLabel("Password", { exact: true }).fill("wrong-password1")
    await page.getByRole("button", { name: "Sign in" }).click()
    await expect(page.getByText("Invalid user ID/email or password")).toBeVisible()
    await expect(page).toHaveURL(/\/login/)
  })

  test("unauthenticated users are sent to login; wrong roles are sent home", async ({ page }) => {
    await page.goto("/admin")
    await expect(page).toHaveURL(/\/login/)
    await login(page, "rahul")
    await page.goto("/admin")
    await expect(page).toHaveURL(/\/candidate$/)
    await page.goto("/employer")
    await expect(page).toHaveURL(/\/candidate$/)
  })

  test("new employers land on a pending-verification notice", async ({ page }) => {
    await signupEmployer(page)
    await expect(page.getByTestId("employer-pending")).toBeVisible()
  })

  test("admin sees platform stats", async ({ page }) => {
    await login(page, "admin")
    await expect(page).toHaveURL(/\/admin/)
    await expect(page.getByTestId("stat-candidates")).toHaveText(/\d+/)
  })
})

import { expect, test } from "@playwright/test"
import { login, logout, signupEmployer, navTo } from "./helpers"

test.describe("F4 · employer verification", () => {
  test("admin rejects with a note, employer resubmits, admin approves", async ({ page }) => {
    const emp = await signupEmployer(page)
    await expect(page.getByTestId("employer-pending")).toBeVisible()
    await logout(page)

    await login(page, "admin")
    await page.getByRole("link", { name: /Pending approvals/ }).click()
    await page.getByRole("link", { name: emp.companyName }).click()
    await expect(page.getByTestId("domain-check")).toContainText("No website")
    await page.getByRole("button", { name: "Reject" }).click()
    await expect(page.getByText("Add a note explaining why")).toBeVisible()
    await page.getByLabel("Note to employer").fill("Please provide your company website")
    await page.getByRole("button", { name: "Reject" }).click()
    await expect(page.getByText(/is now rejected/)).toBeVisible()
    await logout(page)

    await login(page, emp.username)
    await expect(page.getByTestId("employer-blocked")).toContainText("Please provide your company website")
    await page.getByRole("link", { name: "Update your details and resubmit" }).click()
    await page.getByLabel("Website").fill("https://corp.example")
    await page.getByRole("button", { name: "Save and resubmit" }).click()
    await expect(page.getByText("Saved and sent for verification")).toBeVisible()
    await navTo(page, "Overview")
    await expect(page.getByTestId("employer-pending")).toBeVisible()
    await logout(page)

    await login(page, "admin")
    await page.goto("/admin/employers?status=PENDING")
    await page.getByRole("link", { name: emp.companyName }).click()
    await expect(page.getByTestId("domain-check")).toContainText("Matches website")
    await page.getByRole("button", { name: "Approve" }).click()
    await expect(page.getByText(/is now approved/)).toBeVisible()
    await logout(page)

    await login(page, emp.username)
    await expect(page.getByTestId("employer-pending")).toHaveCount(0)
    await expect(page.getByTestId("employer-blocked")).toHaveCount(0)
  })
})

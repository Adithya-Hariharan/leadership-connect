import { expect, test } from "@playwright/test"
import { login, navTo } from "./helpers"

// Earlier specs (F6–F8) created jobs, applications and invitations for Acme and Rahul.
test.describe("F9 · dashboards", () => {
  test("admin overview and employer-wise report", async ({ page }) => {
    await login(page, "admin")
    await expect(page.getByTestId("admin-hiring-funnel")).toContainText("Applications")
    await expect(page.getByTestId("admin-invite-funnel")).toContainText("Invitations sent")
    await expect(page.getByTestId("admin-weekly")).toBeVisible()
    await navTo(page, "Employer activity")
    const acme = page.getByTestId("activity-table").getByRole("row").filter({ hasText: "Acme Foods Pvt Ltd" })
    await expect(acme).toBeVisible()
  })

  test("employer dashboard lists postings with outcomes", async ({ page }) => {
    await login(page, "acme")
    await expect(page.getByTestId("stat-jobs-posted")).not.toHaveText("0")
    await expect(page.getByTestId("employer-job-stats")).toContainText("Head of Sales")
    await expect(page.getByTestId("employer-funnel")).toContainText("Invitations sent")
  })

  test("candidate dashboard shows employer-wise activity", async ({ page }) => {
    await login(page, "rahul")
    await expect(page.getByTestId("stat-jobs-applied")).not.toHaveText("0")
    await expect(page.getByTestId("candidate-employer-stats")).toContainText("Acme Foods Pvt Ltd")
  })
})

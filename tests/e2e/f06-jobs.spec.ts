import { expect, test } from "@playwright/test"
import { PrismaClient } from "@prisma/client"
import { login, logout, signupCandidate, signupEmployer, uid, search, navTo } from "./helpers"

const db = new PrismaClient()
test.afterAll(() => db.$disconnect())

test.describe("F6 · jobs", () => {
  test("pending employers are kept out of job posting", async ({ page }) => {
    await signupEmployer(page)
    await page.goto("/employer/jobs/new")
    await expect(page).toHaveURL(/\/employer$/)
    await expect(page.getByTestId("employer-pending")).toBeVisible()
  })

  test("employer drafts, publishes, edits and closes a job; candidates see it only while live", async ({ page }) => {
    const title = `Group CFO ${uid()}`
    await login(page, "acme")
    await navTo(page, "Jobs")
    await page.getByRole("link", { name: "Post a job" }).first().click()

    await page.getByRole("button", { name: "Save draft" }).click()
    await expect(page.getByText("Enter a job title")).toBeVisible()

    await page.getByLabel("Job title").fill(title)
    await page.getByLabel("Location").fill("Mumbai")
    await page.getByLabel("Role description").fill("Own finance, treasury, investor relations and M&A for a ₹5,000 Cr consumer business.")
    await page.getByLabel("Min experience (yrs)").fill("18")
    await page.getByLabel("Max experience (yrs)").fill("12")
    await page.getByRole("button", { name: "Save draft" }).click()
    await expect(page.getByText("Must be at least the minimum")).toBeVisible()
    await page.getByLabel("Max experience (yrs)").fill("28")
    await page.getByRole("button", { name: "Save draft" }).click()
    await expect(page.getByRole("status")).toHaveText("Saved.")
    await expect(page.getByText("Draft", { exact: true })).toBeVisible()

    await page.getByRole("link", { name: "Edit" }).click()
    await page.getByRole("button", { name: "Publish for 30 days" }).click()
    await expect(page.getByRole("status")).toContainText("live for 30 days")
    const jobUrl = page.url().split("?")[0]
    await logout(page)

    await signupCandidate(page)
    await navTo(page, "Find jobs")
    await search(page, title)
    const card = page.getByTestId("job-card").filter({ hasText: title })
    await expect(card).toContainText("Acme Foods Pvt Ltd")
    await card.getByRole("link").click()
    await expect(page.getByTestId("job-company")).toHaveText("Acme Foods Pvt Ltd")
    const candidateUrl = page.url()
    await logout(page)

    await login(page, "acme")
    await page.goto(jobUrl)
    await page.getByRole("button", { name: "Close" }).click()
    await page.getByRole("button", { name: "Close job" }).click()
    await expect(page.getByText("Job closed to new applications")).toBeVisible()
    await logout(page)

    await login(page, "rahul")
    await page.goto(candidateUrl)
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible()
  })

  test("confidential postings hide the company from candidates", async ({ page }) => {
    const title = `Confidential CHRO ${uid()}`
    await login(page, "acme")
    await page.goto("/employer/jobs/new")
    await page.getByLabel("Job title").fill(title)
    await page.getByLabel("Location").fill("Bengaluru")
    await page.getByLabel("Role description").fill("Lead people strategy for 12,000 employees across India and South-East Asia.")
    await page.getByRole("switch", { name: "Confidential posting" }).click()
    await page.getByRole("button", { name: "Publish for 30 days" }).click()
    await expect(page.getByRole("status")).toContainText("live")
    await logout(page)

    await login(page, "rahul")
    await page.goto("/candidate/jobs")
    await search(page, title)
    const card = page.getByTestId("job-card").filter({ hasText: title })
    await expect(card).toContainText("Confidential")
    await expect(card).not.toContainText("Acme")
  })

  test("admin reactivates an expired job", async ({ page }) => {
    const title = `Expired COO ${uid()}`
    const acme = await db.employerProfile.findFirstOrThrow({ where: { companyName: "Acme Foods Pvt Ltd" } })
    const job = await db.job.create({
      data: { employerId: acme.id, title, description: "An expired leadership role used for testing reactivation.", location: "Delhi", status: "EXPIRED", publishedAt: new Date(Date.now() - 40 * 864e5), expiresAt: new Date(Date.now() - 10 * 864e5) },
    })
    await login(page, "admin")
    await page.goto("/admin/jobs?status=EXPIRED")
    await page.getByRole("link", { name: title }).click()
    await page.getByRole("button", { name: "Reactivate" }).click()
    await page.getByRole("button", { name: "Reactivate" }).last().click()
    await expect(page.getByText("Reactivated for 30 days")).toBeVisible()
    expect((await db.job.findUniqueOrThrow({ where: { id: job.id } })).status).toBe("ACTIVE")
  })
})

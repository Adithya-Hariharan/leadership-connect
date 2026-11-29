import { expect, test } from "@playwright/test"
import { PrismaClient } from "@prisma/client"
import { lastEmail } from "../helpers/mail"
import { login, logout, uid, search, navTo } from "./helpers"

const db = new PrismaClient()
test.afterAll(() => db.$disconnect())
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF")

test.describe("F7 · applications and pipeline", () => {
  test("screened application unlocks the profile; employer shortlists; candidate sees the update", async ({ page }) => {
    const tag = uid()
    const jobTitle = `Head of Sales ${tag}`
    const rahul = await db.candidateProfile.findFirstOrThrow({ where: { user: { username: "rahul" } } })

    // Employer builds a questionnaire and a job that uses it
    await login(page, "acme")
    await navTo(page, "Questionnaires")
    await page.getByRole("link", { name: "New questionnaire" }).first().click()
    await page.getByLabel("Questionnaire title").fill(`Sales screen ${tag}`)
    await page.getByLabel("Question", { exact: true }).fill("Have you managed a team of over 500?")
    await page.getByLabel("Answer type").click()
    await page.getByRole("option", { name: "Yes / No" }).click()
    await page.getByRole("button", { name: "Save questionnaire" }).click()
    await expect(page.getByTestId("questionnaire-row").filter({ hasText: `Sales screen ${tag}` })).toBeVisible()

    await page.goto("/employer/jobs/new")
    await page.getByLabel("Job title").fill(jobTitle)
    await page.getByLabel("Location").fill("Mumbai")
    await page.getByLabel("Role description").fill("Lead national sales for a leading FMCG brand with 900 people.")
    await page.getByLabel("Screening questionnaire").click()
    await page.getByRole("option", { name: `Sales screen ${tag}` }).click()
    await page.getByRole("button", { name: "Publish for 30 days" }).click()
    await expect(page.getByRole("status")).toContainText("live")
    const jobPath = new URL(page.url()).pathname

    // Before Rahul applies, Acme sees only the anonymous summary
    await page.goto(`/employer/candidates/${rahul.id}`)
    await expect(page.getByTestId("anonymous-profile")).toBeVisible()
    await expect(page.locator("main")).not.toContainText("Rahul")
    await expect(page.locator("main")).not.toContainText("Hindustan Consumer")
    await logout(page)

    // Rahul can't apply until the resume is uploaded
    await login(page, "rahul")
    await navTo(page, "Find jobs")
    await search(page, jobTitle)
    await page.getByTestId("job-card").filter({ hasText: jobTitle }).getByRole("link").click()
    await expect(page.getByTestId("apply-card")).toContainText("resume upload")
    const jobUrl = page.url()
    await page.goto("/candidate/profile")
    await page.getByLabel("Resume file").setInputFiles({ name: "rahul.pdf", mimeType: "application/pdf", buffer: PDF })
    await expect(page.getByTestId("resume-current")).toBeVisible()

    await page.goto(jobUrl)
    await page.getByRole("button", { name: /Apply \(1 screening question\)/ }).click()
    await page.getByRole("button", { name: "Submit application" }).click()
    await expect(page.getByText("This question is required")).toBeVisible()
    await page.getByLabel(/Have you managed a team/).click()
    await page.getByRole("option", { name: "Yes" }).click()
    await page.getByRole("button", { name: "Submit application" }).click()
    await expect(page.getByTestId("apply-card")).toContainText("You’ve applied")
    await logout(page)

    // Employer reviews: new applicant, full profile, answers, resume download, shortlist
    await login(page, "acme")
    await page.goto(jobPath)
    const row = page.getByTestId("applicant-row").filter({ hasText: "Rahul Mehta" })
    await expect(row).toContainText("New")
    await row.getByRole("link", { name: "Rahul Mehta" }).click()
    await expect(page.getByTestId("standard-resume")).toContainText("Hindustan Consumer Ltd")
    await expect(page.getByTestId("answers")).toContainText("Yes")
    const download = page.waitForEvent("download")
    await page.getByRole("button", { name: "Download resume" }).click()
    expect((await download).suggestedFilename()).toBe("Rahul Mehta - Resume.pdf")
    await page.getByRole("button", { name: "Shortlist" }).click()
    await expect(page.getByText("Marked as shortlisted")).toBeVisible()
    await logout(page)

    expect(await lastEmail(db, "rahul.mehta@example.com", "shortlisted")).not.toBeNull()
    await login(page, "rahul")
    await navTo(page, "Applications")
    await expect(page.getByTestId("application-row").filter({ hasText: jobTitle })).toContainText("Shortlisted")
  })
})

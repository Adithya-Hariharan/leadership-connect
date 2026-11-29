import { type Page, expect, test } from "@playwright/test"
import { login, logout, signupCandidate, navTo } from "./helpers"

const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF")

async function pick(page: Page, label: RegExp, option: string) {
  await page.getByLabel(label).click()
  await page.getByRole("option", { name: option, exact: true }).click()
}

test.describe("F5 · candidate profile", () => {
  test("candidate completes every section and reaches 100%", async ({ page }) => {
    const c = await signupCandidate(page)
    await expect(page.getByTestId("profile-nudge")).toBeVisible()
    await page.getByRole("link", { name: "Complete profile" }).click()
    await expect(page.getByTestId("completeness-percent")).not.toHaveText("100%")

    // Personal
    await page.getByLabel(/^Phone/).fill("+91 90000 11111")
    await page.getByLabel(/^Date of birth/).fill("1978-03-15")
    await page.getByLabel(/^Current location/).fill("Mumbai")
    await page.locator("#preferredLocations").fill("Mumbai")
    await page.keyboard.press("Enter")
    await page.getByRole("button", { name: "+ English" }).click()
    await page.getByRole("button", { name: "Save personal details" }).click()
    await expect(page.getByText("Personal details saved")).toBeVisible()

    // Leadership snapshot
    await pick(page, /^Industry/, "FMCG")
    await pick(page, /^Function/, "Sales")
    await pick(page, /^Department/, "Business Unit Leadership")
    await page.getByLabel(/^Experience \(years\)/).fill("19")
    await page.getByLabel(/^Notice period/).fill("90")
    await page.getByLabel(/^Direct reports/).fill("10")
    await page.getByLabel(/^Indirect team size/).fill("600")
    await pick(page, /^Revenue \/ turnover handled/, "₹500–1,000 Cr")
    await page.getByLabel(/^Span of control/).fill("West India")
    await page.getByLabel(/^Expected CTC/).fill("150")
    await page.getByRole("button", { name: "Save leadership details" }).click()
    await expect(page.getByText("Leadership details saved")).toBeVisible()

    // Experience
    await page.getByRole("button", { name: "Add role" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.getByLabel("Designation").fill("Vice President Sales")
    await dialog.getByLabel("Company", { exact: true }).fill("Big Consumer Co")
    await dialog.getByLabel("Start month").fill("2016-04")
    await dialog.getByRole("checkbox").click()
    await dialog.getByRole("button", { name: "Save role" }).click()
    await expect(page.getByTestId("experience-row")).toContainText("Vice President Sales")

    // Education
    await page.getByRole("button", { name: "Add qualification" }).click()
    await page.getByRole("dialog").getByLabel("Qualification").fill("MBA")
    await page.getByRole("dialog").getByLabel("University / institute").fill("IIM Bangalore")
    await page.getByRole("dialog").getByLabel("Passing year").fill("2003")
    await page.getByRole("button", { name: "Save qualification" }).click()
    await expect(page.getByTestId("education-row")).toContainText("IIM Bangalore")

    // Resume: a renamed non-PDF is rejected, a real PDF is accepted
    await page.getByLabel("Resume file").setInputFiles({ name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") })
    await expect(page.getByText(/Upload a PDF or Word document/)).toBeVisible()
    await page.getByLabel("Resume file").setInputFiles({ name: "my-cv.pdf", mimeType: "application/pdf", buffer: PDF })
    await expect(page.getByTestId("resume-current")).toContainText("my-cv.pdf")

    await expect(page.getByTestId("completeness-percent")).toHaveText("100%")

    // Privacy
    await page.getByRole("radio", { name: /Hidden/ }).click()
    await page.locator("#blockedCompanies").fill("Big Consumer Co")
    await page.keyboard.press("Enter")
    await page.getByRole("button", { name: "Save privacy settings" }).click()
    await expect(page.getByText("Privacy settings saved")).toBeVisible()

    // Standard resume
    await page.getByRole("link", { name: "View standard resume" }).click()
    const resume = page.getByTestId("standard-resume")
    await expect(resume).toContainText(c.fullName)
    await expect(resume).toContainText("Vice President Sales, Big Consumer Co")
    await expect(resume).toContainText("IIM Bangalore")
    await expect(resume).toContainText("Languages")
  })

  test("admin's resume format controls resume sections and required fields", async ({ page }) => {
    await login(page, "admin")
    await navTo(page, "Resume format")
    await page.getByRole("switch", { name: "Show Languages" }).click()
    await page.getByRole("checkbox", { name: "Require Professional headline" }).click()
    await page.getByRole("button", { name: "Save format" }).click()
    await expect(page.getByText("Resume format saved")).toBeVisible()
    await logout(page)

    await signupCandidate(page)
    await page.goto("/candidate/profile")
    await expect(page.getByTestId("completeness")).toContainText("Professional headline")
    await page.goto("/candidate/resume")
    await expect(page.getByTestId("standard-resume")).not.toContainText("Languages")
    await logout(page)

    // Restore the defaults for later tests
    await login(page, "admin")
    await page.goto("/admin/resume-format")
    await page.getByRole("switch", { name: "Show Languages" }).click()
    await page.getByRole("checkbox", { name: "Require Professional headline" }).click()
    await page.getByRole("button", { name: "Save format" }).click()
    await expect(page.getByText("Resume format saved")).toBeVisible()
  })
})

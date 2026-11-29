import { expect, test } from "@playwright/test"
import { PrismaClient } from "@prisma/client"
import bcrypt from "bcryptjs"
import { PASSWORD, login, logout, search, uid, navTo } from "./helpers"

const db = new PrismaClient()
test.afterAll(() => db.$disconnect())

/** A complete, discoverable candidate created directly in the test database. */
async function seedCandidate(tag: string) {
  const [industry, fn, dept] = await Promise.all([
    db.industry.findUniqueOrThrow({ where: { name: "Banking & Financial Services" } }),
    db.jobFunction.findUniqueOrThrow({ where: { name: "Finance" } }),
    db.department.findUniqueOrThrow({ where: { name: "CXO Office" } }),
  ])
  const username = `inv${tag}`
  await db.user.create({
    data: {
      username, email: `${username}@example.com`, passwordHash: await bcrypt.hash(PASSWORD, 10), role: "CANDIDATE", consentAt: new Date(),
      candidate: {
        create: {
          fullName: "Meera Hiddenname", phone: "+91 90000 22222", dateOfBirth: new Date("1976-01-01"),
          headline: `Group CFO ${tag}`, summary: "Led two listed-company IPOs.", currentLocation: "Mumbai", preferredLocations: ["Mumbai"],
          languages: ["English"], totalExperienceMonths: 300, expectedCtcLakhs: 250, noticePeriodDays: 90, teamDirect: 8, teamIndirect: 140,
          revenueBand: "ABOVE_1000_CR", spanOfControl: "India + Middle East", industryId: industry.id, functionId: fn.id, departmentId: dept.id,
          resumePath: "placeholder/cv.pdf", resumeFileName: "cv.pdf", visibility: "ACTIVE",
          educations: { create: { qualification: "CA", university: "ICAI", passingYear: 1998 } },
          experiences: { create: { company: "Secret Bank Ltd", designation: "Group CFO", companySize: "ENTERPRISE", startDate: new Date("2014-01-01"), isCurrent: true, companyIndustryId: industry.id } },
        },
      },
    },
  })
  return username
}

test.describe("F8 · search, invite, accept, revoke", () => {
  test("the full privacy round-trip", async ({ page }) => {
    const tag = uid()
    const username = await seedCandidate(tag)

    // Employer finds an anonymous leader
    await login(page, "acme")
    await navTo(page, "Search leaders")
    await search(page, tag)
    // The tag lives in the free-text headline; cards show the current designation, so match by count
    const card = page.getByTestId("candidate-card")
    await expect(card).toHaveCount(1)
    await expect(card).toContainText("Group CFO")
    await expect(card).toContainText("Actively looking")
    await expect(card).not.toContainText("Meera")
    await card.getByRole("link").click()
    await expect(page.getByTestId("anonymous-profile")).toContainText("Enterprise Banking & Financial Services company")
    await expect(page.locator("main")).not.toContainText("Secret Bank")
    await expect(page.locator("main")).not.toContainText("Hiddenname")
    const candidateUrl = page.url()

    // Invite: too short, then valid
    await page.getByLabel("Message").fill("Hello")
    await page.getByRole("button", { name: "Send invitation" }).click()
    await expect(page.getByText(/at least 20 characters/).first()).toBeVisible()
    await page.getByLabel("Message").fill("We’re looking for a Group CFO to take our NBFC through an IPO in 2027.")
    await page.getByRole("button", { name: "Send invitation" }).click()
    await expect(page.getByTestId("invite-card")).toContainText("Invitation pending")
    await logout(page)

    // Candidate accepts
    await login(page, username)
    await navTo(page, "Invitations")
    const inv = page.getByTestId("invitation").filter({ hasText: "Acme Foods Pvt Ltd" })
    await expect(inv).toContainText("IPO in 2027")
    await inv.getByRole("button", { name: "Accept" }).click()
    await page.getByRole("button", { name: "Accept and share" }).click()
    await expect(inv).toContainText("Accepted")
    await logout(page)

    // Employer now sees everything
    await login(page, "acme")
    await page.goto(candidateUrl)
    await expect(page.getByTestId("standard-resume")).toContainText("Meera Hiddenname")
    await expect(page.getByTestId("standard-resume")).toContainText("Secret Bank Ltd")
    await page.goto("/employer/invites?status=ACCEPTED")
    await expect(page.getByTestId("invite-row").filter({ hasText: "Meera Hiddenname" })).toBeVisible()
    await logout(page)

    // Candidate revokes
    await login(page, username)
    await page.goto("/candidate/invitations")
    await page.getByRole("button", { name: "Revoke access" }).click()
    await page.getByRole("button", { name: "Revoke access" }).last().click()
    await expect(page.getByTestId("invitation").first()).toContainText("Access revoked")
    await logout(page)

    // Employer is back to the anonymous view, and can invite again; this time the candidate declines
    await login(page, "acme")
    await page.goto(candidateUrl)
    await expect(page.getByTestId("anonymous-profile")).toBeVisible()
    await expect(page.locator("main")).not.toContainText("Hiddenname")
    await page.getByLabel("Message").fill("Would you reconsider? The role now includes the Group Treasury mandate.")
    await page.getByRole("button", { name: "Send invitation" }).click()
    await expect(page.getByTestId("invite-card")).toContainText("Invitation pending")
    await logout(page)

    await login(page, username)
    await page.goto("/candidate/invitations?status=SENT")
    await page.getByRole("button", { name: "Decline" }).click()
    await page.getByLabel("Reason for declining").fill("Happy where I am for now")
    await page.getByRole("button", { name: "Decline invitation" }).click()
    await expect(page.getByText(/still doesn’t know who you are/)).toBeVisible()
    await logout(page)

    await login(page, "acme")
    await page.goto("/employer/invites?status=DECLINED")
    await expect(page.getByTestId("invite-row").first()).toContainText("Happy where I am for now")
  })
})

import { expect, test } from "@playwright/test"
import { login, logout, uid, search, navTo } from "./helpers"

test.describe("F3 · admin master data and users", () => {
  test("admin adds, renames and hides an industry", async ({ page }) => {
    const name = `Space Tech ${uid()}`
    await login(page, "admin")
    await navTo(page, "Master data")
    await page.getByLabel("New industry").fill(name)
    await page.getByRole("button", { name: "Add" }).click()
    const row = page.getByTestId("master-row").filter({ hasText: name })
    await expect(row).toBeVisible()

    await row.getByRole("button", { name: `Rename ${name}` }).click()
    // In edit mode the name moves into an input, so locate the editor directly
    await page.getByRole("textbox", { name: "Name", exact: true }).fill(`${name} Renamed`)
    await page.getByRole("button", { name: "Save" }).click()
    const renamed = page.getByTestId("master-row").filter({ hasText: `${name} Renamed` })
    await expect(renamed).toBeVisible()

    await renamed.getByRole("switch", { name: `${name} Renamed active` }).click()
    await expect(renamed.getByText("Hidden")).toBeVisible()

    await page.getByRole("link", { name: "Functions" }).click()
    await expect(page.getByTestId("master-row").first()).toContainText("General Management")
  })

  test("in-use values cannot be deleted", async ({ page }) => {
    await login(page, "admin")
    await page.goto("/admin/masters?kind=industry")
    const row = page.getByTestId("master-row").filter({ hasText: /^FMCG/ })
    await row.getByRole("button", { name: "Delete FMCG" }).click()
    await page.getByRole("button", { name: "Delete", exact: true }).click()
    await expect(page.getByText(/In use by/)).toBeVisible()
  })

  test("admin creates a candidate who can then sign in; deactivation blocks login; delete removes them", async ({ page }) => {
    const s = uid()
    await login(page, "admin")
    await page.goto("/admin/users/new")
    await page.getByLabel("Full name").fill("Admin Made")
    await page.getByLabel("User ID").fill(`made${s}`)
    await page.getByLabel("Email").fill(`made${s}@example.com`)
    await page.getByLabel("Temporary password").fill("Temp12345")
    await page.getByRole("button", { name: "Create user" }).click()
    await expect(page.getByRole("status")).toContainText("User created")
    const detailUrl = page.url()

    await logout(page)
    await login(page, `made${s}`, "Temp12345")
    await expect(page).toHaveURL(/\/candidate/)
    await logout(page)

    await login(page, "admin")
    await page.goto(detailUrl)
    await page.getByRole("switch", { name: "Account active" }).click()
    await page.getByRole("button", { name: "Save changes" }).click()
    await expect(page.getByText("User updated").first()).toBeVisible()
    await logout(page)

    await page.goto("/login")
    await page.getByLabel("User ID or email").fill(`made${s}`)
    await page.getByLabel("Password", { exact: true }).fill("Temp12345")
    await page.getByRole("button", { name: "Sign in" }).click()
    await expect(page.getByText("deactivated")).toBeVisible()

    await login(page, "admin")
    await page.goto(detailUrl)
    await page.getByRole("button", { name: "Delete account" }).click()
    await page.getByRole("button", { name: "Delete permanently" }).click()
    await expect(page).toHaveURL(/\/admin\/users$/)
    await search(page, `made${s}`)
    await expect(page.getByText("No users match")).toBeVisible()
  })

  test("user list search and role filter", async ({ page }) => {
    await login(page, "admin")
    await page.goto("/admin/users")
    await search(page, "acme")
    await expect(page.getByRole("link", { name: "Acme Foods Pvt Ltd" })).toBeVisible()
    await page.goto("/admin/users?role=CANDIDATE")
    await expect(page.getByRole("link", { name: "Acme Foods Pvt Ltd" })).toHaveCount(0)
    await expect(page.getByRole("link", { name: "Rahul Mehta" })).toBeVisible()
  })
})

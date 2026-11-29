import { type Page, expect } from "@playwright/test"

export const PASSWORD = "Leader@2026" // matches prisma/seed-data SEED_PASSWORD

let n = 0
export const uid = () => `${Date.now().toString(36)}${(n++).toString(36)}`

export async function login(page: Page, identifier: string, password = PASSWORD) {
  await page.goto("/login")
  await page.getByLabel("User ID or email").fill(identifier)
  await page.getByLabel("Password", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Sign in" }).click()
  await expect(page.getByTestId("current-user")).toHaveText(identifier.includes("@") ? /.+/ : identifier)
}

/** Clicks a sidebar menu item (desktop layout), never a same-named button or card in the page body. */
export async function navTo(page: Page, label: string) {
  await page.locator("aside nav").getByRole("link", { name: label, exact: true }).click()
}

/** Types into a list's search box and waits until the debounced search has been applied to the URL. */
export async function search(page: Page, text: string) {
  await page.getByLabel("Search").fill(text)
  await expect(page).toHaveURL(new RegExp(`[?&]q=${encodeURIComponent(text).replace(/%20/g, "(\\+|%20)")}`))
}

export async function logout(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click()
  await expect(page).toHaveURL(/\/login/)
}

export async function signupCandidate(page: Page, s = uid()) {
  const username = `cand${s}`
  await page.goto("/signup/candidate")
  await page.getByLabel("Full name").fill(`Test Candidate ${s}`)
  await page.getByLabel("User ID").fill(username)
  await page.getByLabel("Email").fill(`${username}@example.com`)
  await page.getByLabel("Password").fill(PASSWORD)
  await page.getByRole("checkbox", { name: /I agree/ }).click()
  await page.getByRole("button", { name: "Create account" }).click()
  // Anchor the match: /\/candidate/ would also match the /signup/candidate page we start on
  await expect(page).toHaveURL(/\/candidate$/)
  await expect(page.getByTestId("current-user")).toHaveText(username)
  return { username, email: `${username}@example.com`, fullName: `Test Candidate ${s}` }
}

export async function signupEmployer(page: Page, s = uid()) {
  const username = `emp${s}`
  const companyName = `Corp ${s}`
  await page.goto("/signup/employer")
  await page.getByLabel("Company name").fill(companyName)
  await page.getByLabel("GSTIN or CIN").fill("27AAPFU0939F1ZV")
  await page.getByLabel("Contact person").fill("Hiring Manager")
  await page.getByLabel("Contact phone").fill("+91 98765 43210")
  await page.getByLabel("User ID").fill(username)
  await page.getByLabel("Work email").fill(`${username}@corp.example`)
  await page.getByLabel("Password").fill(PASSWORD)
  await page.getByRole("checkbox", { name: /I agree/ }).click()
  await page.getByRole("button", { name: "Register company" }).click()
  await expect(page).toHaveURL(/\/employer$/)
  await expect(page.getByTestId("current-user")).toHaveText(username)
  return { username, email: `${username}@corp.example`, companyName }
}

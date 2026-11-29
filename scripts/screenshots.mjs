// Visual QA: starts the built app, captures pages in light/dark at desktop and phone widths.
// Usage: npm run build && node scripts/screenshots.mjs <outDir> <path[@user]>...
import { spawn, spawnSync } from "node:child_process"
import { mkdirSync } from "node:fs"
import { chromium } from "@playwright/test"

const PORT = 3200
const base = `http://localhost:${PORT}`
const [out, ...targets] = process.argv.slice(2)
mkdirSync(out, { recursive: true })

const server = spawn(`npx next start --port ${PORT}`, { shell: true, stdio: "ignore" })
// Must be synchronous: the server holds Prisma's engine DLL, which blocks later builds on Windows
const stop = () => {
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(server.pid), "/T", "/F"])
  else server.kill()
}

try {
  for (let i = 0; ; i++) {
    try {
      if ((await fetch(base + "/login")).ok) break
    } catch {}
    if (i > 60) throw new Error("server did not start")
    await new Promise((r) => setTimeout(r, 1000))
  }
  const browser = await chromium.launch()
  for (const scheme of ["light", "dark"]) {
    for (const width of [1280, 390]) {
      const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width, height: 860 } })
      const page = await ctx.newPage()
      let loggedIn = null
      for (const t of targets) {
        const [path, user] = t.split("@")
        if (user && loggedIn !== user) {
          await ctx.clearCookies()
          await page.goto(base + "/login")
          await page.getByLabel("User ID or email").fill(user)
          await page.getByLabel("Password", { exact: true }).fill("Leader@2026")
          await page.getByRole("button", { name: "Sign in" }).click()
          await page.getByTestId("current-user").waitFor({ state: "attached" })
          loggedIn = user
        }
        await page.goto(base + path)
        await page.waitForLoadState("load")
        await page.waitForTimeout(500)
        const name = `${path.replace(/\W+/g, "_") || "root"}-${scheme}-${width}.png`
        await page.screenshot({ path: `${out}/${name}`, fullPage: width > 400 })
      }
      await ctx.close()
    }
  }
  await browser.close()
  console.log(`Saved screenshots to ${out}`)
} finally {
  stop()
}

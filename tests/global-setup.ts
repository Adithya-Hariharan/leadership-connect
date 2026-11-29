import { execSync } from "node:child_process"
import { PrismaClient } from "@prisma/client"
import { resetDatabase } from "./helpers/db"

/** Shared by Vitest and Playwright: migrate the test database, then reset it to a known state. */
export default async function globalSetup() {
  if (!process.env.DATABASE_URL?.includes("_test")) throw new Error("Refusing to reset a non-test database")
  execSync("npx prisma migrate deploy", { stdio: "inherit", env: process.env })
  const db = new PrismaClient()
  try {
    await resetDatabase(db)
  } finally {
    await db.$disconnect()
  }
}

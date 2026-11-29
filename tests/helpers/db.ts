import { PrismaClient } from "@prisma/client"
import { seedAdmin, seedDemo, seedMasters } from "../../prisma/seed-data"

/** Wipes every table and re-seeds masters, admin and demo accounts. */
export async function resetDatabase(db: PrismaClient) {
  const tables = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`
  if (tables.length) {
    await db.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`)
  }
  await seedMasters(db)
  await seedAdmin(db)
  await seedDemo(db)
}

let n = 0
/** Unique suffix so tests never collide on usernames/emails. */
export const uid = () => `${Date.now().toString(36)}${(n++).toString(36)}`

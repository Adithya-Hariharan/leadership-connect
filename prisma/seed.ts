import { PrismaClient } from "@prisma/client"
import { seedAdmin, seedDemo, seedMasters } from "./seed-data"

const db = new PrismaClient()

async function main() {
  await seedMasters(db)
  // In production set SEED_ADMIN_PASSWORD and skip demo data with SEED_DEMO=false
  await seedAdmin(db, process.env.SEED_ADMIN_PASSWORD)
  if (process.env.SEED_DEMO !== "false") await seedDemo(db)
  console.log("Seed complete")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())

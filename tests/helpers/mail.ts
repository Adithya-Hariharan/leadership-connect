import type { PrismaClient } from "@prisma/client"

/** Latest email sent to an address (optionally matching a subject fragment). */
export async function lastEmail(db: PrismaClient, to: string, subject?: string) {
  return db.emailOutbox.findFirst({
    where: { to, ...(subject ? { subject: { contains: subject } } : {}) },
    orderBy: { createdAt: "desc" },
  })
}

export function resetTokenFrom(text: string) {
  const match = text.match(/\/reset\?token=([A-Za-z0-9_-]+)/)
  if (!match) throw new Error("No reset link in email")
  return match[1]
}

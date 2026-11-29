import type { AuditAction, Prisma } from "@prisma/client"
import { db } from "@/lib/db"

export function audit(actorId: string | null, action: AuditAction, targetType: string, targetId: string, meta?: Prisma.InputJsonValue) {
  return db.auditLog.create({ data: { actorId, action, targetType, targetId, meta } })
}

import { Prisma } from "@prisma/client"
import { z } from "zod"
import { db } from "@/lib/db"
import type { ActionResult } from "@/lib/validation"

export const MASTER_KINDS = ["industry", "function", "department"] as const
export type MasterKind = (typeof MASTER_KINDS)[number]

export const MASTER_LABELS: Record<MasterKind, { singular: string; plural: string }> = {
  industry: { singular: "Industry", plural: "Industries" },
  function: { singular: "Function", plural: "Functions" },
  department: { singular: "Department", plural: "Departments" },
}

type MasterRow = { id: string; name: string; isActive: boolean; sortOrder: number }

// The three master tables share one shape; this narrows Prisma's delegates to what we use.
type Delegate = {
  findMany(args: object): Promise<MasterRow[]>
  findUnique(args: object): Promise<MasterRow | null>
  create(args: object): Promise<MasterRow>
  update(args: object): Promise<MasterRow>
  delete(args: object): Promise<MasterRow>
  aggregate(args: object): Promise<{ _max: { sortOrder: number | null } }>
}
const table = (kind: MasterKind) =>
  ({ industry: db.industry, function: db.jobFunction, department: db.department })[kind] as unknown as Delegate

const nameSchema = z.string().trim().min(2, "At least 2 characters").max(80)

export async function listMasters(kind: MasterKind, { activeOnly = false } = {}) {
  return table(kind).findMany({
    where: activeOnly ? { isActive: true } : undefined,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  })
}

/** Active options for every dropdown, fetched together. */
export async function masterOptions() {
  const [industries, functions, departments] = await Promise.all(
    MASTER_KINDS.map((k) => listMasters(k, { activeOnly: true })),
  )
  const opt = (rows: MasterRow[]) => rows.map((r) => ({ value: r.id, label: r.name }))
  return { industries: opt(industries), functions: opt(functions), departments: opt(departments) }
}
export type MasterOptions = Awaited<ReturnType<typeof masterOptions>>

async function usageCount(kind: MasterKind, id: string) {
  if (kind === "industry") {
    const [c, e, j, x] = await Promise.all([
      db.candidateProfile.count({ where: { industryId: id } }),
      db.employerProfile.count({ where: { industryId: id } }),
      db.job.count({ where: { industryId: id } }),
      db.experience.count({ where: { companyIndustryId: id } }),
    ])
    return c + e + j + x
  }
  const key = kind === "function" ? "functionId" : "departmentId"
  const [c, j] = await Promise.all([
    db.candidateProfile.count({ where: { [key]: id } }),
    db.job.count({ where: { [key]: id } }),
  ])
  return c + j
}

const duplicate = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002"

export async function createMaster(kind: MasterKind, rawName: unknown): Promise<ActionResult> {
  const parsed = nameSchema.safeParse(rawName)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message, fieldErrors: { name: [parsed.error.issues[0].message] } }
  const max = await table(kind).aggregate({ _max: { sortOrder: true } })
  try {
    await table(kind).create({ data: { name: parsed.data, sortOrder: (max._max.sortOrder ?? -1) + 1 } })
  } catch (e) {
    if (duplicate(e)) return { ok: false, error: `“${parsed.data}” already exists`, fieldErrors: { name: ["Already exists"] } }
    throw e
  }
  return { ok: true, message: `${MASTER_LABELS[kind].singular} added` }
}

export async function renameMaster(kind: MasterKind, id: string, rawName: unknown): Promise<ActionResult> {
  const parsed = nameSchema.safeParse(rawName)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  try {
    await table(kind).update({ where: { id }, data: { name: parsed.data } })
  } catch (e) {
    if (duplicate(e)) return { ok: false, error: `“${parsed.data}” already exists` }
    throw e
  }
  return { ok: true, message: "Renamed" }
}

export async function setMasterActive(kind: MasterKind, id: string, isActive: boolean): Promise<ActionResult> {
  await table(kind).update({ where: { id }, data: { isActive } })
  return { ok: true, message: isActive ? "Activated" : "Hidden from new selections" }
}

export async function moveMaster(kind: MasterKind, id: string, direction: "up" | "down"): Promise<ActionResult> {
  const rows = await listMasters(kind)
  const i = rows.findIndex((r) => r.id === id)
  const j = direction === "up" ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= rows.length) return { ok: true }
  ;[rows[i], rows[j]] = [rows[j], rows[i]]
  await db.$transaction(rows.map((r, order) => (table(kind).update({ where: { id: r.id }, data: { sortOrder: order } }) as never)))
  return { ok: true }
}

/** Deletes unused values; values already referenced must be deactivated instead to keep history intact. */
export async function deleteMaster(kind: MasterKind, id: string): Promise<ActionResult> {
  const used = await usageCount(kind, id)
  if (used > 0) return { ok: false, error: `In use by ${used} record${used === 1 ? "" : "s"}. Deactivate it instead.` }
  await table(kind).delete({ where: { id } })
  return { ok: true, message: "Deleted" }
}

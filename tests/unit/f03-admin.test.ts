import { afterAll, describe, expect, it } from "vitest"
import { db } from "@/lib/db"
import {
  createMaster,
  deleteMaster,
  listMasters,
  masterOptions,
  moveMaster,
  renameMaster,
  setMasterActive,
} from "@/server/masters"
import { verifyPassword } from "@/server/password"
import {
  adminCreateUser,
  adminDeleteUser,
  adminSendResetLink,
  adminSetPassword,
  adminUpdateUser,
  listUsers,
} from "@/server/users-admin"
import { uid } from "../helpers/db"
import { lastEmail } from "../helpers/mail"

afterAll(() => db.$disconnect())
const adminId = async () => (await db.user.findUniqueOrThrow({ where: { username: "admin" } })).id

describe("F3 · master data", () => {
  it("adds values at the end, rejects duplicates and short names", async () => {
    const name = `Aerospace ${uid()}`
    expect((await createMaster("industry", name)).ok).toBe(true)
    const rows = await listMasters("industry")
    expect(rows.at(-1)?.name).toBe(name)
    expect((await createMaster("industry", name)).ok).toBe(false)
    expect((await createMaster("industry", "a")).ok).toBe(false)
  })

  it("renames, reorders and hides values; hidden values leave the dropdowns", async () => {
    const name = `Temp Dept ${uid()}`
    await createMaster("department", name)
    let row = (await listMasters("department")).find((r) => r.name === name)!
    expect((await renameMaster("department", row.id, `${name} Renamed`)).ok).toBe(true)

    const before = await listMasters("department")
    const idx = before.findIndex((r) => r.id === row.id)
    await moveMaster("department", row.id, "up")
    const after = await listMasters("department")
    expect(after.findIndex((r) => r.id === row.id)).toBe(idx - 1)

    await setMasterActive("department", row.id, false)
    const opts = await masterOptions()
    expect(opts.departments.some((o) => o.value === row.id)).toBe(false)
    row = (await listMasters("department")).find((r) => r.id === row.id)!
    expect(row.isActive).toBe(false)
  })

  it("deletes unused values but refuses values that are in use", async () => {
    const name = `Unused ${uid()}`
    await createMaster("function", name)
    const unused = (await listMasters("function")).find((r) => r.name === name)!
    expect((await deleteMaster("function", unused.id)).ok).toBe(true)

    const fmcg = await db.industry.findUniqueOrThrow({ where: { name: "FMCG" } }) // used by demo data
    const res = await deleteMaster("industry", fmcg.id)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/Deactivate it instead/)
  })
})

describe("F3 · user management", () => {
  it("creates candidates, approved employers and admins, with an audit entry and email", async () => {
    const me = await adminId()
    const s = uid()
    const c = await adminCreateUser(me, { role: "CANDIDATE", fullName: "Made By Admin", username: `mba${s}`, email: `mba${s}@example.com`, password: "Temp1234" })
    expect(c.ok).toBe(true)
    const e = await adminCreateUser(me, {
      role: "EMPLOYER", companyName: "Admin Co", contactName: "A. Rao", contactPhone: "+91 9999988888",
      gstOrCin: "29ABCDE1234F1Z5", username: `aco${s}`, email: `aco${s}@adminco.example`, password: "Temp1234",
    })
    expect(e.ok).toBe(true)
    const emp = await db.user.findUniqueOrThrow({ where: { username: `aco${s}` }, include: { employer: true } })
    expect(emp.employer?.status).toBe("APPROVED")
    const a = await adminCreateUser(me, { role: "ADMIN", username: `adm${s}`, email: `adm${s}@example.com`, password: "Temp1234" })
    expect(a.ok).toBe(true)
    expect(await db.auditLog.count({ where: { action: "USER_CREATED", targetId: emp.id } })).toBe(1)
    expect(await lastEmail(db, `mba${s}@example.com`, "created")).not.toBeNull()
  })

  it("reports clashes on update and blocks deactivating yourself", async () => {
    const me = await adminId()
    const s = uid()
    const r = await adminCreateUser(me, { role: "ADMIN", username: `x${s}`, email: `x${s}@example.com`, password: "Temp1234" })
    const id = r.ok ? r.data!.userId : ""
    const clash = await adminUpdateUser(me, id, { username: "rahul", email: `x${s}@example.com`, isActive: true })
    expect(clash.ok).toBe(false)
    if (!clash.ok) expect(clash.fieldErrors?.username).toBeTruthy()
    const self = await adminUpdateUser(me, me, { username: "admin", email: "admin@leadershipconnect.local", isActive: false })
    expect(self.ok).toBe(false)
    expect((await adminUpdateUser(me, id, { username: `x${s}`, email: `x${s}@example.com`, isActive: false })).ok).toBe(true)
    expect((await db.user.findUniqueOrThrow({ where: { id } })).isActive).toBe(false)
  })

  it("sets passwords, emails reset links and deletes accounts with their profiles", async () => {
    const me = await adminId()
    const s = uid()
    const r = await adminCreateUser(me, { role: "CANDIDATE", fullName: "Gone Soon", username: `gone${s}`, email: `gone${s}@example.com`, password: "Temp1234" })
    const id = r.ok ? r.data!.userId : ""
    expect((await adminSetPassword(me, id, "weak")).ok).toBe(false)
    expect((await adminSetPassword(me, id, "Stronger99")).ok).toBe(true)
    expect(await verifyPassword("Stronger99", (await db.user.findUniqueOrThrow({ where: { id } })).passwordHash)).toBe(true)
    expect((await adminSendResetLink(me, id)).ok).toBe(true)
    expect(await lastEmail(db, `gone${s}@example.com`, "Reset")).not.toBeNull()

    expect((await adminDeleteUser(me, me)).ok).toBe(false)
    expect((await adminDeleteUser(me, id)).ok).toBe(true)
    expect(await db.user.findUnique({ where: { id } })).toBeNull()
    expect(await db.candidateProfile.findUnique({ where: { userId: id } })).toBeNull()
    expect(await db.auditLog.count({ where: { action: "USER_DELETED", targetId: id } })).toBe(1)
  })

  it("searches by name/company and filters by role and status", async () => {
    const byName = await listUsers({ q: "Rahul Mehta" })
    expect(byName.rows.map((r) => r.username)).toContain("rahul")
    const byCompany = await listUsers({ q: "acme foods" })
    expect(byCompany.rows.map((r) => r.username)).toContain("acme")
    const admins = await listUsers({ role: "ADMIN" })
    expect(admins.rows.every((r) => r.role === "ADMIN")).toBe(true)
    const inactive = await listUsers({ status: "inactive" })
    expect(inactive.rows.every((r) => !r.isActive)).toBe(true)
  })
})

import { afterAll, describe, expect, it } from "vitest"
import { db } from "@/lib/db"
import { registerEmployer } from "@/server/accounts"
import { domainMatches, listEmployers, setEmployerStatus, setInviteLimit, updateCompanyProfile } from "@/server/employers"
import { uid } from "../helpers/db"
import { lastEmail } from "../helpers/mail"

afterAll(() => db.$disconnect())
const adminId = async () => (await db.user.findUniqueOrThrow({ where: { username: "admin" } })).id

async function newEmployer() {
  const s = uid()
  const input = {
    companyName: `Verify Co ${s}`, contactName: "V. Shah", contactPhone: "+91 98765 43210", website: "https://verifyco.example",
    gstOrCin: "27AAPFU0939F1ZV", username: `ver${s}`, email: `hr${s}@verifyco.example`, password: "Secret123", consent: true,
  }
  await registerEmployer(input)
  const emp = await db.employerProfile.findFirstOrThrow({ where: { user: { username: input.username } } })
  return { ...input, id: emp.id, userId: emp.userId }
}

describe("F4 · employer verification", () => {
  it("approves an employer, emails them and writes an audit entry", async () => {
    const me = await adminId()
    const e = await newEmployer()
    expect((await setEmployerStatus(me, e.id, "APPROVED")).ok).toBe(true)
    const row = await db.employerProfile.findUniqueOrThrow({ where: { id: e.id } })
    expect(row.status).toBe("APPROVED")
    expect(row.approvedAt).not.toBeNull()
    expect(await lastEmail(db, e.email, "verified")).not.toBeNull()
    expect(await db.auditLog.count({ where: { action: "EMPLOYER_STATUS_CHANGED", targetId: e.id } })).toBe(1)
  })

  it("requires a note to reject or suspend, and includes it in the email", async () => {
    const me = await adminId()
    const e = await newEmployer()
    expect((await setEmployerStatus(me, e.id, "REJECTED")).ok).toBe(false)
    expect((await setEmployerStatus(me, e.id, "REJECTED", "GSTIN legal name does not match")).ok).toBe(true)
    expect((await lastEmail(db, e.email, "couldn’t verify"))!.text).toContain("GSTIN legal name does not match")
  })

  it("resubmitting after rejection, or changing the GSTIN after approval, re-queues verification", async () => {
    const me = await adminId()
    const e = await newEmployer()
    await setEmployerStatus(me, e.id, "REJECTED", "Wrong details")
    const base = { companyName: e.companyName, contactName: e.contactName, contactPhone: e.contactPhone, website: e.website, gstOrCin: e.gstOrCin }
    const resubmit = await updateCompanyProfile(e.userId, base)
    expect(resubmit.ok && resubmit.message).toMatch(/verification/)
    expect((await db.employerProfile.findUniqueOrThrow({ where: { id: e.id } })).status).toBe("PENDING")

    await setEmployerStatus(me, e.id, "APPROVED")
    await updateCompanyProfile(e.userId, { ...base, contactName: "New Contact" })
    expect((await db.employerProfile.findUniqueOrThrow({ where: { id: e.id } })).status).toBe("APPROVED")
    await updateCompanyProfile(e.userId, { ...base, gstOrCin: "29ABCDE1234F1Z5" })
    expect((await db.employerProfile.findUniqueOrThrow({ where: { id: e.id } })).status).toBe("PENDING")
  })

  it("suspended employers cannot edit their profile", async () => {
    const me = await adminId()
    const e = await newEmployer()
    await setEmployerStatus(me, e.id, "APPROVED")
    await setEmployerStatus(me, e.id, "SUSPENDED", "Spam invitations")
    const res = await updateCompanyProfile(e.userId, { companyName: "X Co", contactName: "AB", contactPhone: "+91 98765 43210", gstOrCin: e.gstOrCin })
    expect(res.ok).toBe(false)
  })

  it("validates the invite limit", async () => {
    const me = await adminId()
    const e = await newEmployer()
    expect((await setInviteLimit(me, e.id, -1)).ok).toBe(false)
    expect((await setInviteLimit(me, e.id, 1.5)).ok).toBe(false)
    expect((await setInviteLimit(me, e.id, 120)).ok).toBe(true)
    expect((await db.employerProfile.findUniqueOrThrow({ where: { id: e.id } })).monthlyInviteLimit).toBe(120)
  })

  it("lists pending employers first and filters by status", async () => {
    await newEmployer()
    const all = await listEmployers({})
    expect(all.rows[0].status).toBe("PENDING")
    const approved = await listEmployers({ status: "APPROVED" })
    expect(approved.rows.every((r) => r.status === "APPROVED")).toBe(true)
  })

  it("compares the email domain with the website", () => {
    expect(domainMatches("hr@acme.com", "https://www.acme.com")).toBe(true)
    expect(domainMatches("hr@careers.acme.com", "https://acme.com")).toBe(true)
    expect(domainMatches("hr@other.com", "https://acme.com")).toBe(false)
    expect(domainMatches("hr@acme.com", null)).toBeNull()
  })
})

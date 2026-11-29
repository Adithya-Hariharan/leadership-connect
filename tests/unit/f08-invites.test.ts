import { afterAll, describe, expect, it } from "vitest"
import { db } from "@/lib/db"
import { registerEmployer } from "@/server/accounts"
import { accessLevel } from "@/server/candidate-access"
import { setApplicationStatus } from "@/server/applications"
import {
  cancelInvite,
  expireInvites,
  inviteUsage,
  listEmployerInvites,
  respondToInvite,
  revokeInvite,
  searchCandidates,
  sendInvite,
} from "@/server/invites"
import { updatePersonal, updatePrivacy } from "@/server/profile"
import { setInviteLimit } from "@/server/employers"
import { uid } from "../helpers/db"
import { approvedEmployer, publishedJob } from "../helpers/employer"
import { lastEmail } from "../helpers/mail"
import { completeCandidate } from "../helpers/profile"

afterAll(() => db.$disconnect())
const MSG = "We are hiring a CTO to lead our 300-person engineering team in Bengaluru."
const adminId = async () => (await db.user.findUniqueOrThrow({ where: { username: "admin" } })).id

async function tagged(tag: string, fullName?: string) {
  const c = await completeCandidate({ fullName })
  await db.candidateProfile.update({ where: { id: c.candidateId }, data: { headline: `Leader ${tag}`, summary: `Summary ${tag}` } })
  return c
}

describe("F8 · candidate search", () => {
  it("finds visible candidates by expertise, never by name, and hides blocked/hidden ones", async () => {
    const e = await approvedEmployer(`Searchco ${uid()}`)
    const tag = uid()
    const visible = await tagged(tag, `Visible Person`)
    const hidden = await tagged(tag)
    const blocking = await tagged(tag)
    await updatePrivacy(hidden.userId, { visibility: "HIDDEN", blockedCompanies: [] })
    const emp = await db.employerProfile.findUniqueOrThrow({ where: { id: e.employerId } })
    await updatePrivacy(blocking.userId, { visibility: "OPEN", blockedCompanies: [emp.companyName] })

    const ids = (await searchCandidates(e.userId, { q: tag })).rows.map((r) => r.summary.id)
    expect(ids).toEqual([visible.candidateId])
    expect((await searchCandidates(e.userId, { q: "Visible Person" })).total).toBe(0)
    expect(JSON.stringify((await searchCandidates(e.userId, { q: tag })).rows)).not.toContain("Visible Person")
  })

  it("filters by experience and revenue; unapproved employers get nothing", async () => {
    const e = await approvedEmployer()
    const tag = uid()
    const c = await tagged(tag) // 18y 4m, ₹100–500 Cr
    expect((await searchCandidates(e.userId, { q: tag, minExp: "18", maxExp: "18" })).total).toBe(1)
    expect((await searchCandidates(e.userId, { q: tag, minExp: "19" })).total).toBe(0)
    expect((await searchCandidates(e.userId, { q: tag, revenue: "CR_100_500" })).total).toBe(1)
    expect((await searchCandidates(e.userId, { q: tag, revenue: "CR_500_1000" })).total).toBe(0)
    await setInviteLimit(await adminId(), e.employerId, 5)
    expect(c).toBeTruthy()

    const s = uid()
    await registerEmployer({
      companyName: "Unverified", contactName: "U. N.", contactPhone: "+91 98765 43210", website: "", gstOrCin: "27AAPFU0939F1ZV",
      username: `unv${s}`, email: `hr${s}@unverified.example`, password: "Secret123", consent: true,
    })
    const u = await db.user.findUniqueOrThrow({ where: { username: `unv${s}` } })
    expect((await searchCandidates(u.id, { q: tag })).total).toBe(0)
    expect((await sendInvite(u.id, { candidateId: c.candidateId, message: MSG })).ok).toBe(false)
  })
})

describe("F8 · sending invitations", () => {
  it("validates the message, blocks duplicates, and emails the candidate", async () => {
    const e = await approvedEmployer()
    const c = await completeCandidate()
    expect((await sendInvite(e.userId, { candidateId: c.candidateId, message: "Hi" })).ok).toBe(false)
    expect((await sendInvite(e.userId, { candidateId: c.candidateId, message: MSG })).ok).toBe(true)
    expect((await lastEmail(db, c.email, "would like to see your profile"))!.text).toContain(MSG)
    const dup = await sendInvite(e.userId, { candidateId: c.candidateId, message: MSG })
    expect(!dup.ok && dup.error).toMatch(/pending invitation/)
  })

  it("enforces the monthly limit and own active jobs only", async () => {
    const e = await approvedEmployer()
    const other = await approvedEmployer()
    await setInviteLimit(await adminId(), e.employerId, 1)
    const [a, b] = [await completeCandidate(), await completeCandidate()]
    const othersJob = await publishedJob(other.userId)
    expect((await sendInvite(e.userId, { candidateId: a.candidateId, jobId: othersJob, message: MSG })).ok).toBe(false)
    expect((await sendInvite(e.userId, { candidateId: a.candidateId, message: MSG })).ok).toBe(true)
    const over = await sendInvite(e.userId, { candidateId: b.candidateId, message: MSG })
    expect(!over.ok && over.error).toMatch(/all 1 invitations/)
    expect(await inviteUsage(e.employerId)).toEqual({ used: 1, limit: 1, remaining: 0 })
  })

  it("employers can cancel pending invitations; others can't", async () => {
    const e = await approvedEmployer()
    const other = await approvedEmployer()
    const c = await completeCandidate()
    await sendInvite(e.userId, { candidateId: c.candidateId, message: MSG })
    const inv = await db.invite.findFirstOrThrow({ where: { employerId: e.employerId } })
    expect((await cancelInvite(other.userId, inv.id)).ok).toBe(false)
    expect((await cancelInvite(e.userId, inv.id)).ok).toBe(true)
    expect((await respondToInvite(c.userId, inv.id, "accept")).ok).toBe(false)
  })
})

describe("F8 · responding", () => {
  it("accepting unlocks the profile and joins the job pipeline; revoking ends all access", async () => {
    const e = await approvedEmployer()
    const job = await publishedJob(e.userId)
    const c = await completeCandidate()
    await sendInvite(e.userId, { candidateId: c.candidateId, jobId: job, message: MSG })
    const inv = await db.invite.findFirstOrThrow({ where: { employerId: e.employerId, candidateId: c.candidateId } })

    const names = async () => (await listEmployerInvites(e.userId)).map((r) => r.candidateName)
    expect(await names()).toEqual([null])
    const intruder = await completeCandidate()
    expect((await respondToInvite(intruder.userId, inv.id, "accept")).ok).toBe(false)

    expect((await respondToInvite(c.userId, inv.id, "accept")).ok).toBe(true)
    expect(await accessLevel(e.employerId, c.candidateId)).toBe("full")
    expect(await names()).toEqual([c.fullName])
    const app = await db.application.findFirstOrThrow({ where: { jobId: job, candidateId: c.candidateId } })
    expect(app.viaInviteId).toBe(inv.id)
    expect(await lastEmail(db, e.email, "accepted your invitation")).not.toBeNull()
    expect((await respondToInvite(c.userId, inv.id, "decline")).ok).toBe(false)

    await setApplicationStatus(e.userId, app.id, "SELECTED")
    expect((await revokeInvite(c.userId, inv.id)).ok).toBe(true)
    expect(await accessLevel(e.employerId, c.candidateId)).toBe("anonymous")
    expect((await db.application.findUniqueOrThrow({ where: { id: app.id } })).status).toBe("WITHDRAWN")
  })

  it("accepting requires a complete profile", async () => {
    const e = await approvedEmployer()
    const c = await completeCandidate()
    await sendInvite(e.userId, { candidateId: c.candidateId, message: MSG })
    const inv = await db.invite.findFirstOrThrow({ where: { employerId: e.employerId } })
    await updatePersonal(c.userId, { fullName: c.fullName, preferredLocations: [], languages: [] })
    const res = await respondToInvite(c.userId, inv.id, "accept")
    expect(!res.ok && res.error).toMatch(/Complete your profile/)
  })

  it("declines with a reason the employer sees, and expired invitations can't be accepted", async () => {
    const e = await approvedEmployer()
    const [a, b] = [await completeCandidate(), await completeCandidate()]
    await sendInvite(e.userId, { candidateId: a.candidateId, message: MSG })
    await sendInvite(e.userId, { candidateId: b.candidateId, message: MSG })
    const [ia, ib] = await Promise.all([
      db.invite.findFirstOrThrow({ where: { employerId: e.employerId, candidateId: a.candidateId } }),
      db.invite.findFirstOrThrow({ where: { employerId: e.employerId, candidateId: b.candidateId } }),
    ])
    expect((await respondToInvite(a.userId, ia.id, "decline", "Not relocating")).ok).toBe(true)
    expect((await lastEmail(db, e.email, "declined"))!.text).toContain("Not relocating")
    expect(await accessLevel(e.employerId, a.candidateId)).toBe("anonymous")

    await db.invite.update({ where: { id: ib.id }, data: { expiresAt: new Date(Date.now() - 1000) } })
    expect((await respondToInvite(b.userId, ib.id, "accept")).ok).toBe(false)
    expect((await db.invite.findUniqueOrThrow({ where: { id: ib.id } })).status).toBe("EXPIRED")
  })

  it("the daily job expires stale invitations", async () => {
    const e = await approvedEmployer()
    const c = await completeCandidate()
    await sendInvite(e.userId, { candidateId: c.candidateId, message: MSG })
    await db.invite.updateMany({ where: { employerId: e.employerId }, data: { expiresAt: new Date(Date.now() - 1000) } })
    expect(await expireInvites()).toBeGreaterThanOrEqual(1)
    expect((await db.invite.findFirstOrThrow({ where: { employerId: e.employerId } })).status).toBe("EXPIRED")
  })
})

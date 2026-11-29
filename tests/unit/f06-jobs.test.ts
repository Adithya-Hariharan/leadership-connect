import { differenceInDays } from "date-fns"
import { afterAll, describe, expect, it } from "vitest"
import { GET as cronGET } from "@/app/api/cron/expire-jobs/route"
import { db } from "@/lib/db"
import { registerEmployer } from "@/server/accounts"
import { setEmployerStatus } from "@/server/employers"
import {
  adminEditJob,
  adminJobAction,
  employerJobAction,
  expireJobs,
  getLiveJob,
  listEmployerJobs,
  publicCompany,
  saveJob,
  searchJobs,
} from "@/server/jobs"
import { uid } from "../helpers/db"
import { approvedEmployer, jobInput, publishedJob } from "../helpers/employer"

afterAll(() => db.$disconnect())
const adminId = async () => (await db.user.findUniqueOrThrow({ where: { username: "admin" } })).id

describe("F6 · posting jobs", () => {
  it("unverified employers cannot post", async () => {
    const s = uid()
    await registerEmployer({
      companyName: "Pending Co", contactName: "P. Rao", contactPhone: "+91 98765 43210", website: "", gstOrCin: "27AAPFU0939F1ZV",
      username: `pend${s}`, email: `hr${s}@pendingco.example`, password: "Secret123", consent: true,
    })
    const user = await db.user.findUniqueOrThrow({ where: { username: `pend${s}` } })
    const res = await saveJob(user.id, jobInput(), { publish: true })
    expect(!res.ok && res.error).toMatch(/verified/)
  })

  it("publishing sets a 30-day window; drafts stay private", async () => {
    const e = await approvedEmployer()
    const draft = await saveJob(e.userId, jobInput(), { publish: false })
    const draftJob = await db.job.findUniqueOrThrow({ where: { id: draft.ok ? draft.data!.jobId : "" } })
    expect(draftJob.status).toBe("DRAFT")
    expect(await getLiveJob(draftJob.id)).toBeNull()

    const pub = await saveJob(e.userId, jobInput(), { id: draftJob.id, publish: true })
    expect(pub.ok).toBe(true)
    const live = await db.job.findUniqueOrThrow({ where: { id: draftJob.id } })
    expect(live.status).toBe("ACTIVE")
    expect(differenceInDays(live.expiresAt!, new Date())).toBeGreaterThanOrEqual(29)
    expect(await getLiveJob(live.id)).not.toBeNull()
  })

  it("editing a live job keeps its expiry date", async () => {
    const e = await approvedEmployer()
    const id = await publishedJob(e.userId)
    const before = await db.job.findUniqueOrThrow({ where: { id } })
    await db.job.update({ where: { id }, data: { expiresAt: new Date(Date.now() + 5 * 864e5) } })
    await saveJob(e.userId, jobInput({ title: "Renamed COO role" }), { id, publish: true })
    const after = await db.job.findUniqueOrThrow({ where: { id } })
    expect(after.title).toBe("Renamed COO role")
    expect(differenceInDays(after.expiresAt!, new Date())).toBeLessThanOrEqual(5)
    expect(after.publishedAt?.getTime()).toBe(before.publishedAt?.getTime())
  })

  it("validates ranges and required fields", async () => {
    const e = await approvedEmployer()
    const res = await saveJob(e.userId, jobInput({ minExperienceYears: "20", maxExperienceYears: "10", ctcMinLakhs: "300", ctcMaxLakhs: "100", description: "too short" }), { publish: true })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(Object.keys(res.fieldErrors ?? {})).toEqual(expect.arrayContaining(["maxExperienceYears", "ctcMaxLakhs", "description"]))
  })

  it("employers can't touch other employers' jobs", async () => {
    const owner = await approvedEmployer()
    const other = await approvedEmployer()
    const id = await publishedJob(owner.userId)
    expect((await saveJob(other.userId, jobInput({ title: "Hijacked" }), { id, publish: false })).ok).toBe(false)
    expect((await employerJobAction(other.userId, id, "close")).ok).toBe(false)
    expect((await db.job.findUniqueOrThrow({ where: { id } })).status).toBe("ACTIVE")
  })

  it("renew, close and delete", async () => {
    const e = await approvedEmployer()
    const id = await publishedJob(e.userId)
    await db.job.update({ where: { id }, data: { status: "EXPIRED", expiresAt: new Date(Date.now() - 864e5) } })
    expect((await employerJobAction(e.userId, id, "renew")).ok).toBe(true)
    const renewed = await db.job.findUniqueOrThrow({ where: { id } })
    expect(renewed.status).toBe("ACTIVE")
    expect(differenceInDays(renewed.expiresAt!, new Date())).toBeGreaterThanOrEqual(29)
    expect((await employerJobAction(e.userId, id, "close")).ok).toBe(true)
    expect((await employerJobAction(e.userId, id, "renew")).ok).toBe(false)
    expect((await employerJobAction(e.userId, id, "delete")).ok).toBe(true)
    expect((await listEmployerJobs(e.userId)).some((j) => j.id === id)).toBe(false)
  })
})

describe("F6 · finding jobs", () => {
  it("shows only live jobs from approved employers, even before the cron runs", async () => {
    const e = await approvedEmployer()
    const live = await publishedJob(e.userId, { title: `Live CFO ${uid()}` })
    const stale = await publishedJob(e.userId, { title: `Stale CFO ${uid()}` })
    await db.job.update({ where: { id: stale }, data: { expiresAt: new Date(Date.now() - 1000) } }) // still ACTIVE
    const ids = (await searchJobs({ q: "CFO" })).rows.map((r) => r.id)
    expect(ids).toContain(live)
    expect(ids).not.toContain(stale)

    await setEmployerStatus(await adminId(), e.employerId, "SUSPENDED", "Investigating")
    expect((await searchJobs({ q: "CFO" })).rows.map((r) => r.id)).not.toContain(live)
  })

  it("filters by industry, location and experience", async () => {
    const e = await approvedEmployer()
    const it = await db.industry.findUniqueOrThrow({ where: { name: "Information Technology" } })
    const tag = uid()
    const id = await publishedJob(e.userId, { title: `CTO ${tag}`, industryId: it.id, location: "Hyderabad", minExperienceYears: "15", maxExperienceYears: "22" })
    expect((await searchJobs({ q: tag, industry: it.id })).rows.map((r) => r.id)).toEqual([id])
    expect((await searchJobs({ q: tag, location: "hyder" })).total).toBe(1)
    expect((await searchJobs({ q: tag, location: "Chennai" })).total).toBe(0)
    expect((await searchJobs({ q: tag, exp: "18" })).total).toBe(1)
    expect((await searchJobs({ q: tag, exp: "10" })).total).toBe(0)
    expect((await searchJobs({ q: tag, exp: "30" })).total).toBe(0)
  })

  it("confidential jobs hide the company name", async () => {
    const e = await approvedEmployer("Secret Motors Ltd")
    const fmcg = await db.industry.findUniqueOrThrow({ where: { name: "Automotive" } })
    await db.employerProfile.update({ where: { id: e.employerId }, data: { companySize: "LARGE", industryId: fmcg.id } })
    const id = await publishedJob(e.userId, { isConfidential: true })
    const job = await getLiveJob(id)
    const shown = publicCompany(job!)
    expect(shown.confidential).toBe(true)
    expect(shown.name).toBe("Confidential · Large Automotive company")
    expect(shown.name).not.toContain("Secret Motors")
  })
})

describe("F6 · expiry and admin controls", () => {
  it("expireJobs flips overdue jobs; the cron route requires the secret", async () => {
    const e = await approvedEmployer()
    const id = await publishedJob(e.userId)
    await db.job.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1000) } })
    expect(await expireJobs()).toBeGreaterThanOrEqual(1)
    expect((await db.job.findUniqueOrThrow({ where: { id } })).status).toBe("EXPIRED")

    expect((await cronGET(new Request("http://x/api/cron/expire-jobs"))).status).toBe(401)
    const ok = await cronGET(new Request("http://x/api/cron/expire-jobs", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } }))
    expect(ok.status).toBe(200)
  })

  it("admin reactivates expired jobs, edits and deletes, with audit entries", async () => {
    const me = await adminId()
    const e = await approvedEmployer()
    const id = await publishedJob(e.userId)
    expect((await adminJobAction(me, id, "reactivate")).ok).toBe(false) // already active
    await db.job.update({ where: { id }, data: { status: "EXPIRED" } })
    expect((await adminJobAction(me, id, "reactivate")).ok).toBe(true)
    const job = await db.job.findUniqueOrThrow({ where: { id } })
    expect(job.status).toBe("ACTIVE")
    expect(differenceInDays(job.expiresAt!, new Date())).toBeGreaterThanOrEqual(29)
    expect((await adminEditJob(me, id, jobInput({ title: "Admin-corrected title" }))).ok).toBe(true)
    expect((await db.job.findUniqueOrThrow({ where: { id } })).title).toBe("Admin-corrected title")
    expect((await adminJobAction(me, id, "delete")).ok).toBe(true)
    expect(await getLiveJob(id)).toBeNull()
    expect(await db.auditLog.count({ where: { action: "JOB_ADMIN_CHANGE", targetId: id } })).toBe(3)
  })
})

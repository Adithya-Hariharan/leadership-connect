import { afterAll, describe, expect, it } from "vitest"
import { db } from "@/lib/db"
import { applyToJob, setApplicationStatus } from "@/server/applications"
import { respondToInvite, sendInvite } from "@/server/invites"
import { adminStats, candidateStats, employerActivity, employerStats } from "@/server/stats"
import { approvedEmployer, publishedJob } from "../helpers/employer"
import { completeCandidate } from "../helpers/profile"

afterAll(() => db.$disconnect())
const MSG = "We would love to talk to you about a leadership role on our team."

describe("F9 · dashboards", () => {
  it("counts postings, applicants, invitations and outcomes consistently across roles", async () => {
    const e = await approvedEmployer()
    const jobA = await publishedJob(e.userId, { title: "Role A" })
    const jobB = await publishedJob(e.userId, { title: "Role B", isConfidential: true })
    const [c1, c2, c3] = [await completeCandidate(), await completeCandidate(), await completeCandidate()]

    await applyToJob(c1.userId, jobA, {})
    await applyToJob(c2.userId, jobA, {})
    await applyToJob(c1.userId, jobB, {})
    const [a1, a2] = await Promise.all([
      db.application.findFirstOrThrow({ where: { jobId: jobA, candidateId: c1.candidateId } }),
      db.application.findFirstOrThrow({ where: { jobId: jobA, candidateId: c2.candidateId } }),
    ])
    await setApplicationStatus(e.userId, a1.id, "SELECTED")
    await setApplicationStatus(e.userId, a2.id, "REJECTED")

    await sendInvite(e.userId, { candidateId: c3.candidateId, message: MSG })
    const inv = await db.invite.findFirstOrThrow({ where: { employerId: e.employerId, candidateId: c3.candidateId } })
    await respondToInvite(c3.userId, inv.id, "accept")

    const es = await employerStats(e.employerId)
    expect(es.tiles).toEqual({ jobsPosted: 2, activeJobs: 2, applicants: 3, newApplicants: 1 })
    expect(es.inviteFunnel.map((s) => s.value)).toEqual([1, 1, 1, 1])
    const rowA = es.jobs.find((j) => j.title === "Role A")!
    expect(rowA).toMatchObject({ applicants: 2, shortlisted: 1, selected: 1, rejected: 1 })
    expect(es.weekly.at(-1)!.value).toBe(3)
    expect(es.weekly).toHaveLength(8)

    const cs = await candidateStats(c1.candidateId)
    expect(cs.tiles).toMatchObject({ applied: 2, selected: 1, shortlisted: 0 })
    // The confidential job is reported under its anonymous label, not the company name
    expect(cs.employers.map((r) => r.company)).toEqual(expect.arrayContaining([e.companyName, expect.stringMatching(/^Confidential/)]))

    const cs3 = await candidateStats(c3.candidateId)
    expect(cs3.employers).toEqual([expect.objectContaining({ company: e.companyName, invites: 1, accepted: 1, applications: 0 })])

    const [row] = await employerActivity(e.companyName)
    expect(row).toMatchObject({ jobsPosted: 2, activeJobs: 2, applicants: 3, invitesSent: 1, invitesAccepted: 1, shortlisted: 1, selected: 1, rejected: 1 })

    const as = await adminStats()
    expect(as.tiles.activeJobs).toBeGreaterThanOrEqual(2)
    expect(as.hiringFunnel[0].value).toBeGreaterThanOrEqual(3)
    expect(as.weekly.at(-1)!.value).toBeGreaterThanOrEqual(3)
  })
})

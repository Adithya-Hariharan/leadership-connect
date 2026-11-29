import { afterAll, describe, expect, it } from "vitest"
import { db } from "@/lib/db"
import { registerCandidate } from "@/server/accounts"
import { applyToJob, checkAnswers, listCandidateApplications, listJobApplicants, setApplicationStatus, withdrawApplication } from "@/server/applications"
import { accessLevel, getCandidateView, isBlocked, normalizeCompany, resumeDownloadUrl } from "@/server/candidate-access"
import { saveJob } from "@/server/jobs"
import { updatePrivacy } from "@/server/profile"
import { deleteQuestionnaire, saveQuestionnaire } from "@/server/questionnaires"
import { uid } from "../helpers/db"
import { approvedEmployer, jobInput, publishedJob } from "../helpers/employer"
import { lastEmail } from "../helpers/mail"
import { completeCandidate } from "../helpers/profile"

afterAll(() => db.$disconnect())

const yesNo = { title: "Screen", questions: [{ text: "Have you led a P&L above ₹500 Cr?", type: "YES_NO", options: [], required: true }] }

describe("F7 · screening answers", () => {
  const qs = [
    { id: "a", text: "Led a P&L?", type: "YES_NO" as const, options: [], required: true },
    { id: "b", text: "Region?", type: "SINGLE_CHOICE" as const, options: ["North", "South"], required: true },
    { id: "c", text: "Anything else?", type: "TEXT" as const, options: [], required: false },
  ]
  it("validates required, yes/no and choice answers, and snapshots question text", () => {
    expect("errors" in checkAnswers(qs, {})).toBe(true)
    const bad = checkAnswers(qs, { a: "Maybe", b: "East" })
    expect("errors" in bad && Object.keys(bad.errors)).toEqual(["a", "b"])
    const ok = checkAnswers(qs, { a: "Yes", b: "South" })
    expect("answers" in ok && ok.answers).toEqual([
      { questionId: "a", question: "Led a P&L?", answer: "Yes" },
      { questionId: "b", question: "Region?", answer: "South" },
    ])
  })
})

describe("F7 · applying", () => {
  it("requires a complete profile", async () => {
    const e = await approvedEmployer()
    const job = await publishedJob(e.userId)
    const s = uid()
    await registerCandidate({ fullName: "Half Done", username: `half${s}`, email: `half${s}@example.com`, password: "Secret123", consent: true })
    const u = await db.user.findUniqueOrThrow({ where: { username: `half${s}` } })
    const res = await applyToJob(u.id, job, {})
    expect(!res.ok && res.error).toMatch(/Complete your profile/)
  })

  it("applies once, notifies the employer, and allows re-applying after withdrawing", async () => {
    const e = await approvedEmployer()
    const job = await publishedJob(e.userId)
    const c = await completeCandidate()
    expect((await applyToJob(c.userId, job, {})).ok).toBe(true)
    expect((await applyToJob(c.userId, job, {})).ok).toBe(false)
    expect(await lastEmail(db, e.email, "New applicant")).not.toBeNull()
    const [app] = await listCandidateApplications(c.userId)
    expect((await withdrawApplication(c.userId, app.id)).ok).toBe(true)
    expect((await applyToJob(c.userId, job, {})).ok).toBe(true)
    expect((await db.application.findUniqueOrThrow({ where: { id: app.id } })).status).toBe("APPLIED")
  })

  it("enforces the job's questionnaire", async () => {
    const e = await approvedEmployer()
    const q = await saveQuestionnaire({ id: e.userId, role: "EMPLOYER" }, yesNo)
    const job = await publishedJob(e.userId, { questionnaireId: q.ok ? q.data!.id : "" })
    const c = await completeCandidate()
    const missing = await applyToJob(c.userId, job, {})
    expect(!missing.ok && missing.error).toMatch(/screening/)
    const qid = (await db.question.findFirstOrThrow({ where: { questionnaireId: q.ok ? q.data!.id : "" } })).id
    expect((await applyToJob(c.userId, job, { [qid]: "Yes" })).ok).toBe(true)
    const app = await db.application.findFirstOrThrow({ where: { jobId: job, candidateId: c.candidateId } })
    expect(app.answers).toEqual([{ questionId: qid, question: yesNo.questions[0].text, answer: "Yes" }])
  })

  it("closed or expired jobs can't be applied to", async () => {
    const e = await approvedEmployer()
    const job = await publishedJob(e.userId)
    await db.job.update({ where: { id: job }, data: { expiresAt: new Date(Date.now() - 1000) } })
    const c = await completeCandidate()
    expect((await applyToJob(c.userId, job, {})).ok).toBe(false)
  })
})

describe("F7 · the privacy rule", () => {
  it("anonymous before applying, full after, anonymous again after withdrawing", async () => {
    const e = await approvedEmployer()
    const job = await publishedJob(e.userId)
    const c = await completeCandidate({ fullName: "Priya Secretname" })
    expect(await accessLevel(e.employerId, c.candidateId)).toBe("anonymous")

    const anon = await getCandidateView(e.userId, c.candidateId)
    const leaked = JSON.stringify(anon)
    for (const secret of ["Priya", "Secretname", c.email, "+91 90000 12345", "Infotech Global", "1980", "90"]) expect(leaked).not.toContain(secret)
    expect(anon.level === "anonymous" && anon.summary.roles[0].company).toBe("Large Information Technology company")
    expect((await resumeDownloadUrl(e.userId, c.candidateId)) ).toEqual({ error: expect.stringMatching(/access/) })

    await applyToJob(c.userId, job, {})
    const full = await getCandidateView(e.userId, c.candidateId)
    expect(full.level).toBe("full")
    expect(full.level === "full" && full.profile.fullName).toBe("Priya Secretname")
    const dl = await resumeDownloadUrl(e.userId, c.candidateId)
    expect("url" in dl).toBe(true)
    expect(await db.auditLog.count({ where: { action: "RESUME_DOWNLOAD", targetId: c.candidateId, actorId: e.userId } })).toBe(1)

    await getCandidateView(e.userId, c.candidateId) // second view the same day isn't logged again
    expect(await db.auditLog.count({ where: { action: "CV_UNLOCK_VIEW", targetId: c.candidateId, actorId: e.userId } })).toBe(1)

    const [app] = await listCandidateApplications(c.userId)
    await withdrawApplication(c.userId, app.id)
    expect(await accessLevel(e.employerId, c.candidateId)).toBe("anonymous")
  })

  it("hidden or blocking candidates are invisible, unless they applied", async () => {
    const e = await approvedEmployer(`Zenith Foods Pvt. Ltd. ${uid()}`)
    const employer = await db.employerProfile.findUniqueOrThrow({ where: { id: e.employerId } })
    const c = await completeCandidate()
    await updatePrivacy(c.userId, { visibility: "OPEN", blockedCompanies: [employer.companyName.replace("Pvt. Ltd.", "")] })
    expect(await accessLevel(e.employerId, c.candidateId)).toBe("none")
    await updatePrivacy(c.userId, { visibility: "HIDDEN", blockedCompanies: [] })
    expect(await accessLevel(e.employerId, c.candidateId)).toBe("none")
    await applyToJob(c.userId, await publishedJob(e.userId), {})
    expect(await accessLevel(e.employerId, c.candidateId)).toBe("full")
  })

  it("normalises company names for blocking", () => {
    expect(normalizeCompany("Acme Foods Pvt. Ltd.")).toBe("acme foods")
    expect(isBlocked("Acme Foods Private Limited", ["acme foods"])).toBe(true)
    expect(isBlocked("Acme Foods India Pvt Ltd", ["Acme"])).toBe(true)
    expect(isBlocked("Acmeco Holdings", ["Acme"])).toBe(false)
    expect(isBlocked("Zenith", ["Pvt Ltd"])).toBe(false)
  })
})

describe("F7 · pipeline", () => {
  it("only the job's employer moves candidates; candidates are emailed", async () => {
    const owner = await approvedEmployer()
    const other = await approvedEmployer()
    const job = await publishedJob(owner.userId, { title: "Pipeline role" })
    const c = await completeCandidate()
    await applyToJob(c.userId, job, {})
    const app = await db.application.findFirstOrThrow({ where: { jobId: job } })

    expect(await listJobApplicants(other.userId, job)).toBeNull()
    expect((await setApplicationStatus(other.userId, app.id, "SELECTED")).ok).toBe(false)
    expect((await setApplicationStatus(owner.userId, app.id, "SHORTLISTED")).ok).toBe(true)
    expect(await lastEmail(db, c.email, "shortlisted")).not.toBeNull()
    expect((await setApplicationStatus(owner.userId, app.id, "WITHDRAWN" as never)).ok).toBe(false)
    const list = await listJobApplicants(owner.userId, job)
    expect(list?.counts.SHORTLISTED).toBe(1)

    await withdrawApplication(c.userId, app.id)
    expect((await setApplicationStatus(owner.userId, app.id, "SELECTED")).ok).toBe(false)
  })
})

describe("F7 · questionnaires", () => {
  it("validates choices; employers can attach global and own questionnaires only", async () => {
    const admin = await db.user.findUniqueOrThrow({ where: { username: "admin" } })
    const e = await approvedEmployer()
    const other = await approvedEmployer()
    const bad = await saveQuestionnaire({ id: e.userId, role: "EMPLOYER" }, { title: "Bad", questions: [{ text: "Pick one region", type: "SINGLE_CHOICE", options: ["Only"], required: true }] })
    expect(!bad.ok && bad.fieldErrors?.["questions.0.options"]).toBeTruthy()

    const global = await saveQuestionnaire({ id: admin.id, role: "ADMIN" }, { ...yesNo, title: "Standard" })
    const mine = await saveQuestionnaire({ id: other.userId, role: "EMPLOYER" }, yesNo)
    const gid = global.ok ? global.data!.id : ""
    const oid = mine.ok ? mine.data!.id : ""
    expect((await db.questionnaire.findUniqueOrThrow({ where: { id: gid } })).isGlobal).toBe(true)
    expect((await saveJob(e.userId, jobInput({ questionnaireId: gid }), { publish: true })).ok).toBe(true)
    expect((await saveJob(e.userId, jobInput({ questionnaireId: oid }), { publish: true })).ok).toBe(false)
    expect((await saveQuestionnaire({ id: e.userId, role: "EMPLOYER" }, yesNo, oid)).ok).toBe(false)
  })

  it("can't delete a questionnaire used by a live job", async () => {
    const e = await approvedEmployer()
    const me = { id: e.userId, role: "EMPLOYER" }
    const q = await saveQuestionnaire(me, yesNo)
    const qid = q.ok ? q.data!.id : ""
    const job = await publishedJob(e.userId, { questionnaireId: qid })
    expect((await deleteQuestionnaire(me, qid)).ok).toBe(false)
    await db.job.update({ where: { id: job }, data: { status: "CLOSED" } })
    expect((await deleteQuestionnaire(me, qid)).ok).toBe(true)
    expect((await db.job.findUniqueOrThrow({ where: { id: job } })).questionnaireId).toBeNull()
  })
})

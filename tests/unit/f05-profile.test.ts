import { existsSync } from "node:fs"
import path from "node:path"
import { afterAll, afterEach, describe, expect, it } from "vitest"
import { db } from "@/lib/db"
import { DEFAULT_RESUME_FORMAT } from "@/lib/profile-fields"
import { registerCandidate } from "@/server/accounts"
import {
  deleteEducation,
  deleteExperience,
  profileStatus,
  removeResume,
  saveEducation,
  saveExperience,
  updateCareer,
  updatePersonal,
  updatePrivacy,
  uploadResume,
} from "@/server/profile"
import { getResumeFormat, saveResumeFormat } from "@/server/resume-format"
import { readSignedLocal, signedResumeUrl } from "@/server/storage"
import { uid } from "../helpers/db"
import { PDF_BYTES, completeCandidate } from "../helpers/profile"

afterAll(() => db.$disconnect())
afterEach(() => saveResumeFormat(DEFAULT_RESUME_FORMAT))

async function blank() {
  const s = uid()
  await registerCandidate({ fullName: "Blank Slate", username: `blank${s}`, email: `blank${s}@example.com`, password: "Secret123", consent: true })
  return (await db.user.findUniqueOrThrow({ where: { username: `blank${s}` } })).id
}

describe("F5 · profile completeness", () => {
  it("a new candidate starts incomplete; a filled profile is 100%", async () => {
    const id = await blank()
    const before = await profileStatus(id)
    expect(before.complete).toBe(false)
    expect(before.percent).toBeLessThan(10)
    expect(before.missing.map((m) => m.key)).toContain("resume")

    const full = await completeCandidate()
    const after = await profileStatus(full.userId)
    expect(after.missing).toEqual([])
    expect(after.percent).toBe(100)
    expect(after.profile.totalExperienceMonths).toBe(18 * 12 + 4)
  })

  it("follows the admin's required-field list", async () => {
    const full = await completeCandidate()
    await saveResumeFormat({ ...DEFAULT_RESUME_FORMAT, required: [...DEFAULT_RESUME_FORMAT.required, "headline"] })
    expect((await profileStatus(full.userId)).complete).toBe(true) // headline is filled
    await updatePersonal(full.userId, { fullName: full.fullName, preferredLocations: [], languages: [] })
    const status = await profileStatus(full.userId)
    expect(status.missing.map((m) => m.key)).toEqual(expect.arrayContaining(["headline", "phone", "languages"]))
  })
})

describe("F5 · validation and ownership", () => {
  it("rejects under-18 dates of birth and dedupes tags", async () => {
    const id = await blank()
    const young = new Date(Date.now() - 10 * 365 * 864e5).toISOString().slice(0, 10)
    expect((await updatePersonal(id, { fullName: "Blank Slate", dateOfBirth: young, preferredLocations: [], languages: [] })).ok).toBe(false)
    await updatePersonal(id, { fullName: "Blank Slate", preferredLocations: ["Pune", "Pune"], languages: ["English"] })
    expect((await profileStatus(id)).profile.preferredLocations).toEqual(["Pune"])
  })

  it("rejects unknown or hidden master values", async () => {
    const id = await blank()
    expect((await updateCareer(id, { industryId: "not-a-real-id" })).ok).toBe(false)
    const hidden = await db.industry.create({ data: { name: `Hidden ${uid()}`, isActive: false } })
    expect((await updateCareer(id, { industryId: hidden.id })).ok).toBe(false)
  })

  it("rejects end dates before start and requires an end unless current", async () => {
    const id = await blank()
    const base = { company: "Acme", designation: "VP", startMonth: "2020-06", isCurrent: false }
    const noEnd = await saveExperience(id, { ...base, endMonth: "" })
    expect(!noEnd.ok && noEnd.fieldErrors?.endMonth?.[0]).toMatch(/end month/)
    const backwards = await saveExperience(id, { ...base, endMonth: "2019-01" })
    expect(!backwards.ok && backwards.fieldErrors?.endMonth?.[0]).toMatch(/after start/)
  })

  it("candidates cannot edit or delete another candidate's rows", async () => {
    const owner = await completeCandidate()
    const intruder = await blank()
    const edu = await db.education.findFirstOrThrow({ where: { candidateId: owner.candidateId } })
    const exp = await db.experience.findFirstOrThrow({ where: { candidateId: owner.candidateId } })
    expect((await saveEducation(intruder, { id: edu.id, qualification: "Hacked", university: "X Uni", passingYear: "2000" })).ok).toBe(false)
    expect((await deleteEducation(intruder, edu.id)).ok).toBe(false)
    expect((await deleteExperience(intruder, exp.id)).ok).toBe(false)
    expect((await db.education.findUniqueOrThrow({ where: { id: edu.id } })).qualification).toBe("B.Tech")
  })

  it("saves visibility and blocked companies", async () => {
    const id = await blank()
    expect((await updatePrivacy(id, { visibility: "HIDDEN", blockedCompanies: ["Acme Foods", "Acme Foods", "Zenith"] })).ok).toBe(true)
    const p = (await profileStatus(id)).profile
    expect(p.visibility).toBe("HIDDEN")
    expect(p.blockedCompanies).toEqual(["Acme Foods", "Zenith"])
  })
})

describe("F5 · resume storage", () => {
  const storage = path.resolve(process.env.STORAGE_DIR ?? "./storage-test")

  it("accepts real PDFs only, by content not file name", async () => {
    const id = await blank()
    const fake = await uploadResume(id, new File([new TextEncoder().encode("MZ executable")], "cv.pdf", { type: "application/pdf" }))
    expect(!fake.ok && fake.error).toMatch(/PDF or Word/)
    const big = await uploadResume(id, new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.pdf"))
    expect(!big.ok && big.error).toMatch(/5 MB/)
    expect((await uploadResume(id, new File([PDF_BYTES], "cv.pdf"))).ok).toBe(true)
  })

  it("replacing or removing a resume deletes the old file", async () => {
    const id = await blank()
    await uploadResume(id, new File([PDF_BYTES], "one.pdf"))
    const first = (await profileStatus(id)).profile.resumePath!
    expect(existsSync(path.join(storage, first))).toBe(true)
    await uploadResume(id, new File([PDF_BYTES], "two.pdf"))
    const second = (await profileStatus(id)).profile
    expect(second.resumeFileName).toBe("two.pdf")
    expect(existsSync(path.join(storage, first))).toBe(false)
    await removeResume(id)
    expect(existsSync(path.join(storage, second.resumePath!))).toBe(false)
    expect((await profileStatus(id)).profile.resumePath).toBeNull()
  })

  it("signed links work, but not when tampered with or expired", async () => {
    const full = await completeCandidate()
    const key = (await profileStatus(full.userId)).profile.resumePath!
    const url = new URL(await signedResumeUrl(key, "Resume.pdf"), "http://x")
    const file = await readSignedLocal(url.searchParams)
    expect(Buffer.from(file!.bytes).subarray(0, 4).toString()).toBe("%PDF")

    const tampered = new URLSearchParams(url.searchParams)
    tampered.set("key", key.replace(/^[^/]+/, "someone-else"))
    expect(await readSignedLocal(tampered)).toBeNull()

    const expired = new URLSearchParams(url.searchParams)
    expired.set("exp", String(Math.floor(Date.now() / 1000) - 10))
    expect(await readSignedLocal(expired)).toBeNull() // signature no longer matches either
  })
})

describe("F5 · resume format", () => {
  it("saves order/visibility and rejects broken formats", async () => {
    const sections = [...DEFAULT_RESUME_FORMAT.sections].reverse().map((s) => ({ ...s, enabled: s.key !== "languages" }))
    expect((await saveResumeFormat({ sections, required: ["resume"] })).ok).toBe(true)
    const saved = await getResumeFormat()
    expect(saved.sections[0].key).toBe("locations")
    expect(saved.sections.find((s) => s.key === "languages")?.enabled).toBe(false)
    expect((await saveResumeFormat({ sections: sections.slice(1), required: [] })).ok).toBe(false)
    expect((await saveResumeFormat({ sections: sections.map((s) => ({ ...s, enabled: false })), required: [] })).ok).toBe(false)
  })
})

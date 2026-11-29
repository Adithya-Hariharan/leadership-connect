import { afterAll, describe, expect, it } from "vitest"
import { db } from "@/lib/db"
import { registerCandidate, registerEmployer } from "@/server/accounts"
import { verifyPassword } from "@/server/password"
import { uid } from "../helpers/db"

afterAll(() => db.$disconnect())

const candidate = (s = uid()) => ({
  fullName: "Anita Desai",
  username: `anita${s}`,
  email: `anita${s}@example.com`,
  password: "Secret123",
  consent: true,
})
const employer = (s = uid()) => ({
  companyName: "Zenith Motors",
  contactName: "K. Iyer",
  contactPhone: "+91 98765 43210",
  website: "",
  gstOrCin: "27AAPFU0939F1ZV",
  username: `zenith${s}`,
  email: `hr${s}@zenith-motors.example`,
  password: "Secret123",
  consent: true,
})

describe("F1 · candidate registration", () => {
  it("creates a user with a hashed password, profile, consent timestamp and welcome email", async () => {
    const input = candidate()
    const res = await registerCandidate(input)
    expect(res.ok).toBe(true)
    const user = await db.user.findUniqueOrThrow({ where: { username: input.username }, include: { candidate: true } })
    expect(user.role).toBe("CANDIDATE")
    expect(user.passwordHash).not.toBe(input.password)
    expect(await verifyPassword(input.password, user.passwordHash)).toBe(true)
    expect(user.candidate?.fullName).toBe("Anita Desai")
    expect(user.consentAt).not.toBeNull()
    expect(await db.emailOutbox.count({ where: { to: input.email, subject: { contains: "Welcome" } } })).toBe(1)
  })

  it("normalises user ID and email to lowercase", async () => {
    const s = uid()
    const res = await registerCandidate({ ...candidate(s), username: `MiXeD${s}`, email: `MiXeD${s}@Example.com` })
    expect(res.ok).toBe(true)
    expect(await db.user.findUnique({ where: { username: `mixed${s}` } })).not.toBeNull()
  })

  it("rejects a duplicate user ID and a duplicate email with field errors", async () => {
    const input = candidate()
    await registerCandidate(input)
    const again = await registerCandidate({ ...input })
    expect(again.ok).toBe(false)
    if (!again.ok) {
      expect(again.fieldErrors?.username?.[0]).toMatch(/taken/)
      expect(again.fieldErrors?.email?.[0]).toMatch(/already exists/)
    }
  })

  it("requires consent, a valid email and a strong password", async () => {
    const res = await registerCandidate({ ...candidate(), consent: false, email: "nope", password: "short" })
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(Object.keys(res.fieldErrors ?? {})).toEqual(expect.arrayContaining(["consent", "email", "password"]))
    }
  })
})

describe("F1 · employer registration", () => {
  it("creates a PENDING employer and notifies admins", async () => {
    const input = employer()
    const res = await registerEmployer(input)
    expect(res.ok).toBe(true)
    const user = await db.user.findUniqueOrThrow({ where: { username: input.username }, include: { employer: true } })
    expect(user.role).toBe("EMPLOYER")
    expect(user.employer?.status).toBe("PENDING")
    expect(user.employer?.gstOrCin).toBe("27AAPFU0939F1ZV")
    expect(await db.emailOutbox.count({ where: { to: "admin@leadershipconnect.local", subject: { contains: "Zenith Motors" } } })).toBeGreaterThan(0)
  })

  it("accepts a CIN as well as a GSTIN", async () => {
    const res = await registerEmployer({ ...employer(), gstOrCin: "u72200ka2010ptc012345" })
    expect(res.ok).toBe(true)
  })

  it("rejects personal email domains and invalid GSTIN/CIN", async () => {
    const res = await registerEmployer({ ...employer(), email: "someone@gmail.com", gstOrCin: "12345" })
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.fieldErrors?.email?.[0]).toMatch(/company email/)
      expect(res.fieldErrors?.gstOrCin?.[0]).toMatch(/GSTIN/)
    }
  })
})

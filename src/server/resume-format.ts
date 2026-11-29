import type { Prisma } from "@prisma/client"
import { z } from "zod"
import { db } from "@/lib/db"
import {
  DEFAULT_RESUME_FORMAT,
  PROFILE_FIELDS,
  RESUME_SECTIONS,
  type ResumeFormat,
} from "@/lib/profile-fields"
import type { ActionResult } from "@/lib/validation"

const KEY = "resumeFormat"

const formatSchema = z.object({
  sections: z
    .array(z.object({ key: z.enum(RESUME_SECTIONS.map((s) => s.key) as [string, ...string[]]), enabled: z.boolean() }))
    .refine((s) => new Set(s.map((x) => x.key)).size === RESUME_SECTIONS.length && s.length === RESUME_SECTIONS.length, "Every section must appear exactly once"),
  required: z.array(z.enum(PROFILE_FIELDS.map((f) => f.key) as [string, ...string[]])),
})

export async function getResumeFormat(): Promise<ResumeFormat> {
  const row = await db.setting.findUnique({ where: { key: KEY } })
  const parsed = formatSchema.safeParse(row?.value)
  return parsed.success ? (parsed.data as ResumeFormat) : DEFAULT_RESUME_FORMAT
}

export async function saveResumeFormat(input: unknown): Promise<ActionResult> {
  const parsed = formatSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  if (!parsed.data.sections.some((s) => s.enabled)) return { ok: false, error: "Enable at least one resume section" }
  const value = parsed.data as unknown as Prisma.InputJsonValue
  await db.setting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } })
  return { ok: true, message: "Resume format saved" }
}

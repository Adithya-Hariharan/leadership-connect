import { z } from "zod"
import { db } from "@/lib/db"
import { type ActionResult, zodFailDeep } from "@/lib/validation"

export const questionnaireSchema = z.object({
  title: z.string().trim().min(3, "Give it a title").max(100),
  questions: z
    .array(
      z
        .object({
          text: z.string().trim().min(5, "Write the question").max(300),
          type: z.enum(["TEXT", "YES_NO", "SINGLE_CHOICE"]),
          options: z.array(z.string().trim().min(1).max(100)).max(10).default([]),
          required: z.boolean().default(true),
        })
        .refine((q) => q.type !== "SINGLE_CHOICE" || q.options.length >= 2, { path: ["options"], message: "Add at least two options" }),
    )
    .min(1, "Add at least one question")
    .max(20, "At most 20 questions"),
})
export type QuestionnaireInput = z.input<typeof questionnaireSchema>

/** Admins see/edit global ones; employers see their own (and use global ones on jobs). */
export async function listQuestionnaires(user: { id: string; role: string }) {
  return db.questionnaire.findMany({
    where: user.role === "ADMIN" ? { isGlobal: true } : { ownerId: user.id },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { questions: true, jobs: true } } },
  })
}

export async function getOwnQuestionnaire(user: { id: string; role: string }, id: string) {
  return db.questionnaire.findFirst({
    where: { id, ...(user.role === "ADMIN" ? { isGlobal: true } : { ownerId: user.id }) },
    include: { questions: { orderBy: { order: "asc" } } },
  })
}

export async function saveQuestionnaire(user: { id: string; role: string }, input: unknown, id?: string): Promise<ActionResult<{ id: string }>> {
  const parsed = questionnaireSchema.safeParse(input)
  if (!parsed.success) return zodFailDeep(parsed.error)
  const questions = parsed.data.questions.map((q, order) => ({ ...q, options: q.type === "SINGLE_CHOICE" ? q.options : [], order }))
  if (id) {
    const existing = await getOwnQuestionnaire(user, id)
    if (!existing) return { ok: false, error: "Questionnaire not found" }
    // Questions are replaced wholesale; existing application answers keep their own copy of the text
    await db.$transaction([
      db.question.deleteMany({ where: { questionnaireId: id } }),
      db.questionnaire.update({ where: { id }, data: { title: parsed.data.title, questions: { create: questions } } }),
    ])
    return { ok: true, message: "Questionnaire saved", data: { id } }
  }
  const q = await db.questionnaire.create({
    data: { title: parsed.data.title, ownerId: user.id, isGlobal: user.role === "ADMIN", questions: { create: questions } },
  })
  return { ok: true, message: "Questionnaire created", data: { id: q.id } }
}

export async function deleteQuestionnaire(user: { id: string; role: string }, id: string): Promise<ActionResult> {
  const existing = await getOwnQuestionnaire(user, id)
  if (!existing) return { ok: false, error: "Questionnaire not found" }
  const live = await db.job.count({ where: { questionnaireId: id, status: "ACTIVE" } })
  if (live) return { ok: false, error: `Used by ${live} live job${live === 1 ? "" : "s"}. Detach it first.` }
  await db.$transaction([
    db.job.updateMany({ where: { questionnaireId: id }, data: { questionnaireId: null } }),
    db.questionnaire.delete({ where: { id } }),
  ])
  return { ok: true, message: "Questionnaire deleted" }
}

import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { requireUser } from "@/auth"
import { PageHeader } from "@/components/app-shell"
import { type EditorQuestion, QuestionnaireEditor } from "@/components/questionnaire-editor"
import { getOwnQuestionnaire } from "@/server/questionnaires"
import { adminSaveQuestionnaireAction } from "../../actions"

export const metadata: Metadata = { title: "Edit questionnaire" }

export default async function EditQuestionnaire({ params }: { params: Promise<{ id: string }> }) {
  const [me, { id }] = await Promise.all([requireUser("ADMIN"), params])
  const q = await getOwnQuestionnaire(me, id)
  if (!q) notFound()
  async function save(v: { title: string; questions: EditorQuestion[] }) {
    "use server"
    return adminSaveQuestionnaireAction(v, id)
  }
  return (
    <>
      <PageHeader title="Edit questionnaire" description="Changes apply to future applications. Past answers keep the original question text." />
      <QuestionnaireEditor
        initial={{ title: q.title, questions: q.questions.map((x) => ({ text: x.text, type: x.type, options: x.options, required: x.required })) }}
        onSave={save}
      />
    </>
  )
}

import type { Metadata } from "next"
import { requireUser } from "@/auth"
import { PageHeader } from "@/components/app-shell"
import { type EditorQuestion, QuestionnaireEditor } from "@/components/questionnaire-editor"
import { adminSaveQuestionnaireAction } from "../../actions"

export const metadata: Metadata = { title: "New questionnaire" }

export default async function NewQuestionnaire() {
  await requireUser("ADMIN")
  async function save(v: { title: string; questions: EditorQuestion[] }) {
    "use server"
    return adminSaveQuestionnaireAction(v)
  }
  return (
    <>
      <PageHeader title="New questionnaire" />
      <QuestionnaireEditor initial={{ title: "", questions: [] }} onSave={save} />
    </>
  )
}

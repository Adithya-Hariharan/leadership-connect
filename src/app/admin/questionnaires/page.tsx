import type { Metadata } from "next"
import Link from "next/link"
import { Plus } from "lucide-react"
import { requireUser } from "@/auth"
import { PageHeader } from "@/components/app-shell"
import { QuestionnaireList } from "@/components/questionnaire-list"
import { buttonVariants } from "@/components/ui/button"
import { listQuestionnaires } from "@/server/questionnaires"
import { adminDeleteQuestionnaireAction } from "../actions"

export const metadata: Metadata = { title: "Questionnaires" }

export default async function QuestionnairesPage() {
  const me = await requireUser("ADMIN")
  const rows = await listQuestionnaires(me)
  return (
    <>
      <PageHeader
        title="Screening questionnaires"
        description="Standard questionnaires every employer can attach to their jobs."
        actions={<Link href="/admin/questionnaires/new" className={buttonVariants()}><Plus /> New questionnaire</Link>}
      />
      <QuestionnaireList rows={rows} basePath="/admin/questionnaires" onDelete={adminDeleteQuestionnaireAction} />
    </>
  )
}

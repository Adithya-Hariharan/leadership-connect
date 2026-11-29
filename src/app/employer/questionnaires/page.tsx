import type { Metadata } from "next"
import Link from "next/link"
import { Plus } from "lucide-react"
import { requireUser } from "@/auth"
import { PageHeader } from "@/components/app-shell"
import { QuestionnaireList } from "@/components/questionnaire-list"
import { buttonVariants } from "@/components/ui/button"
import { listQuestionnaires } from "@/server/questionnaires"
import { deleteQuestionnaireAction } from "../actions"

export const metadata: Metadata = { title: "Questionnaires" }

export default async function QuestionnairesPage() {
  const me = await requireUser("EMPLOYER")
  const rows = await listQuestionnaires(me)
  return (
    <>
      <PageHeader
        title="Screening questionnaires"
        description="Attach a questionnaire to a job to screen applicants. Standard questionnaires from the platform are also available when posting."
        actions={<Link href="/employer/questionnaires/new" className={buttonVariants()}><Plus /> New questionnaire</Link>}
      />
      <QuestionnaireList rows={rows} basePath="/employer/questionnaires" onDelete={deleteQuestionnaireAction} />
    </>
  )
}

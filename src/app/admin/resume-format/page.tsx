import type { Metadata } from "next"
import { PageHeader } from "@/components/app-shell"
import { getResumeFormat } from "@/server/resume-format"
import { FormatEditor } from "./format-editor"

export const metadata: Metadata = { title: "Resume format" }

export default async function ResumeFormatPage() {
  const format = await getResumeFormat()
  return (
    <>
      <PageHeader
        title="Resume format"
        description="Decide which sections appear in the standard leadership resume and in what order, and which profile details candidates must complete before applying."
      />
      <FormatEditor initial={format} />
    </>
  )
}

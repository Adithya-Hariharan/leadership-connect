import type { Metadata } from "next"
import { PageHeader } from "@/components/app-shell"
import { PrintButton } from "@/components/print-button"
import { StandardResume } from "@/components/standard-resume"
import { currentCandidate } from "@/server/current"
import { getProfile } from "@/server/profile"
import { getResumeFormat } from "@/server/resume-format"

export const metadata: Metadata = { title: "Standard resume" }

export default async function ResumePage() {
  const { user } = await currentCandidate()
  const [profile, format] = await Promise.all([getProfile(user.id), getResumeFormat()])
  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title="Standard resume"
          description="Generated from your profile in the platform’s standard format. Employers who unlock your profile see this alongside your uploaded resume."
          actions={<PrintButton />}
        />
      </div>
      <StandardResume profile={profile} format={format} email={user.email ?? undefined} />
    </>
  )
}

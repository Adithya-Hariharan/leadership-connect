import type { Metadata } from "next"
import { PageHeader } from "@/components/app-shell"
import { EMPTY_JOB } from "@/components/job-form"
import { approvedEmployer } from "@/server/current"
import { jobFormOptions } from "@/server/job-form-data"
import { EmployerJobForm } from "../employer-job-form"

export const metadata: Metadata = { title: "Post a job" }

export default async function NewJob() {
  const { user } = await approvedEmployer()
  const options = await jobFormOptions(user.id)
  return (
    <>
      <PageHeader title="Post a job" description="Publish now for 30 days, or save a draft to finish later." />
      <EmployerJobForm initial={EMPTY_JOB} options={options} mode="new" />
    </>
  )
}

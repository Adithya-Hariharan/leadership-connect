import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PageHeader } from "@/components/app-shell"
import { approvedEmployer } from "@/server/current"
import { jobFormOptions, jobToForm } from "@/server/job-form-data"
import { getEmployerJob } from "@/server/jobs"
import { EmployerJobForm } from "../../employer-job-form"

export const metadata: Metadata = { title: "Edit job" }

export default async function EditJob({ params }: { params: Promise<{ id: string }> }) {
  const [{ user }, { id }] = await Promise.all([approvedEmployer(), params])
  const job = await getEmployerJob(user.id, id)
  if (!job) notFound()
  const options = await jobFormOptions(user.id)
  return (
    <>
      <PageHeader title={`Edit: ${job.title}`} description={job.status === "ACTIVE" ? "Changes go live immediately. The expiry date doesn’t change." : undefined} />
      <EmployerJobForm id={job.id} initial={jobToForm(job)} options={options} mode={job.status === "ACTIVE" ? "edit-live" : "draft"} />
    </>
  )
}

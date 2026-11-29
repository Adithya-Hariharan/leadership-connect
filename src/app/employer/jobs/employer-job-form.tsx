"use client"

import { JobForm, type JobFormValues } from "@/components/job-form"
import type { Option } from "@/components/simple-select"
import { saveJobAction } from "../actions"

export function EmployerJobForm({
  id,
  initial,
  options,
  mode,
}: {
  id?: string
  initial: JobFormValues
  options: { industries: Option[]; functions: Option[]; departments: Option[]; questionnaires: Option[] }
  mode: "new" | "draft" | "edit-live"
}) {
  return <JobForm initial={initial} options={options} mode={mode} onSubmit={(v, publish) => saveJobAction(v, { id, publish })} />
}

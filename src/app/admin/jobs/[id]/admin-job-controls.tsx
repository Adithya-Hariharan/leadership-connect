"use client"

import type { JobStatus } from "@prisma/client"
import { Ban, RotateCcw, Trash2 } from "lucide-react"
import { ConfirmButton } from "@/components/confirm-button"
import { JobForm, type JobFormValues } from "@/components/job-form"
import type { Option } from "@/components/simple-select"
import { adminEditJobAction, adminJobActionAction } from "../../actions"

export function AdminJobControls({
  id,
  status,
  initial,
  options,
}: {
  id: string
  status: JobStatus
  initial: JobFormValues
  options: { industries: Option[]; functions: Option[]; departments: Option[]; questionnaires: Option[] }
}) {
  return (
    <>
      <div className="mt-4 mb-6 flex flex-wrap gap-2">
        {(status === "EXPIRED" || status === "CLOSED") && (
          <ConfirmButton title="Reactivate this job?" description="It goes live again for 30 days from today." confirmLabel="Reactivate" action={() => adminJobActionAction(id, "reactivate")}>
            <RotateCcw /> Reactivate
          </ConfirmButton>
        )}
        {status === "ACTIVE" && (
          <ConfirmButton title="Close this job?" confirmLabel="Close job" action={() => adminJobActionAction(id, "close")}>
            <Ban /> Close
          </ConfirmButton>
        )}
        {status !== "DELETED" && (
          <ConfirmButton destructive variant="ghost" title="Delete this job?" description="It disappears for the employer and candidates. Application history is kept." confirmLabel="Delete" action={() => adminJobActionAction(id, "delete")}>
            <Trash2 /> Delete
          </ConfirmButton>
        )}
      </div>
      <h2 className="mb-3 text-lg font-semibold">Edit posting</h2>
      <JobForm initial={initial} options={options} mode="admin" onSubmit={(v) => adminEditJobAction(id, v)} />
    </>
  )
}

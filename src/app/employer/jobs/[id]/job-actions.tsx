"use client"

import type { JobStatus } from "@prisma/client"
import { Ban, RefreshCw, Trash2 } from "lucide-react"
import { ConfirmButton } from "@/components/confirm-button"
import { jobAction } from "../../actions"

export function JobActions({ id, status }: { id: string; status: JobStatus }) {
  return (
    <>
      {(status === "ACTIVE" || status === "EXPIRED") && (
        <ConfirmButton title="Renew this job?" description="It will stay live for 30 days from today." confirmLabel="Renew" action={() => jobAction(id, "renew")}>
          <RefreshCw /> Renew 30 days
        </ConfirmButton>
      )}
      {status === "ACTIVE" && (
        <ConfirmButton title="Close this job?" description="It disappears from search and stops taking applications. Existing applicants stay in your pipeline." confirmLabel="Close job" action={() => jobAction(id, "close")}>
          <Ban /> Close
        </ConfirmButton>
      )}
      <ConfirmButton destructive variant="ghost" title="Delete this job?" description="It will be removed from your list. Applicants keep their application history." confirmLabel="Delete" action={() => jobAction(id, "delete")}>
        <Trash2 /> Delete
      </ConfirmButton>
    </>
  )
}

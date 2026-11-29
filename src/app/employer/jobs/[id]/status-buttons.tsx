"use client"

import { useTransition } from "react"
import type { ApplicationStatus } from "@prisma/client"
import { Check, Star, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { applyResult } from "@/lib/form"
import { setApplicationStatusAction } from "../../actions"

/** Shortlist / Select / Reject, showing only the moves that make sense from the current status. */
export function StatusButtons({ id, status }: { id: string; status: ApplicationStatus }) {
  const [pending, start] = useTransition()
  if (status === "WITHDRAWN") return null
  const set = (s: ApplicationStatus) => start(async () => void applyResult(await setApplicationStatusAction(id, s)))
  return (
    <div className="flex gap-1">
      {status === "APPLIED" && (
        <Button size="sm" variant="outline" disabled={pending} onClick={() => set("SHORTLISTED")}><Star /> Shortlist</Button>
      )}
      {status !== "SELECTED" && (
        <Button size="sm" variant="outline" disabled={pending} onClick={() => set("SELECTED")}><Check /> Select</Button>
      )}
      {status !== "REJECTED" && (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => set("REJECTED")} aria-label="Reject"><X /> Reject</Button>
      )}
    </div>
  )
}

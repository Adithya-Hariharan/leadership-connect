"use client"

import { useState, useTransition } from "react"
import type { EmployerStatus } from "@prisma/client"
import { Ban, Check, Loader2, RotateCcw, X } from "lucide-react"
import { Field } from "@/components/field"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { applyResult } from "@/lib/form"
import { setEmployerStatusAction, setInviteLimitAction } from "../../actions"

export function EmployerReview({ id, status, note: savedNote, inviteLimit }: { id: string; status: EmployerStatus; note: string | null; inviteLimit: number }) {
  const [note, setNote] = useState("")
  const [limit, setLimit] = useState(String(inviteLimit))
  const [pending, start] = useTransition()
  const act = (s: EmployerStatus) => start(async () => {
    if (applyResult(await setEmployerStatusAction(id, s, note))) setNote("")
  })

  return (
    <div className="grid content-start gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Decision</CardTitle>
          <CardDescription>The employer is emailed about every decision, including your note.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {savedNote && (
            <p className="rounded-lg bg-muted px-3 py-2 text-sm"><span className="font-medium">Last note:</span> {savedNote}</p>
          )}
          <Field label="Note to employer" htmlFor="note" hint="Required when rejecting or suspending">
            <Textarea id="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            {status !== "APPROVED" && (
              <Button disabled={pending} onClick={() => act("APPROVED")}>
                {pending ? <Loader2 className="animate-spin" /> : status === "SUSPENDED" ? <RotateCcw /> : <Check />}
                {status === "SUSPENDED" ? "Reinstate" : "Approve"}
              </Button>
            )}
            {status === "PENDING" && (
              <Button variant="destructive" disabled={pending} onClick={() => act("REJECTED")}><X /> Reject</Button>
            )}
            {status === "APPROVED" && (
              <Button variant="destructive" disabled={pending} onClick={() => act("SUSPENDED")}><Ban /> Suspend</Button>
            )}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Monthly invitation limit</CardTitle>
          <CardDescription>Caps how many candidates this employer can invite each calendar month.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              start(async () => void applyResult(await setInviteLimitAction(id, Number(limit))))
            }}
          >
            <Field label="Invites per month" htmlFor="limit" className="flex-1">
              <Input id="limit" type="number" min={0} value={limit} onChange={(e) => setLimit(e.target.value)} />
            </Field>
            <Button type="submit" variant="secondary" disabled={pending}>Save</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

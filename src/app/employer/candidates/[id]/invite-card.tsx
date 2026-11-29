"use client"

import { useState, useTransition } from "react"
import { Clock, Loader2, Send } from "lucide-react"
import { Field } from "@/components/field"
import { type Option, SimpleSelect } from "@/components/simple-select"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { applyResult } from "@/lib/form"
import { cancelInviteAction, sendInviteAction } from "../../actions"

export function InviteCard({
  candidateId,
  jobs,
  pending: pendingInvite,
  remaining,
}: {
  candidateId: string
  jobs: Option[]
  pending: { id: string; expiresIn: string } | null
  remaining: number
}) {
  const [jobId, setJobId] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState<string>()
  const [busy, start] = useTransition()

  if (pendingInvite)
    return (
      <Card data-testid="invite-card">
        <CardContent className="grid gap-3">
          <p className="flex items-center gap-2 font-medium"><Clock className="size-4 text-warning" /> Invitation pending</p>
          <p className="text-sm text-muted-foreground">Waiting for the candidate to respond. It {pendingInvite.expiresIn}.</p>
          <Button variant="outline" size="sm" className="justify-self-start" disabled={busy} onClick={() => start(async () => void applyResult(await cancelInviteAction(pendingInvite.id)))}>
            Cancel invitation
          </Button>
        </CardContent>
      </Card>
    )

  return (
    <Card className="border-primary/30" data-testid="invite-card">
      <CardHeader>
        <CardTitle>Invite to share profile</CardTitle>
        <CardDescription>If they accept, you’ll see their name, contacts, employers and resume. {remaining} invitation{remaining === 1 ? "" : "s"} left this month.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            setError(undefined)
            start(async () => {
              const r = await sendInviteAction({ candidateId, jobId, message })
              applyResult(r)
              if (!r.ok) setError(r.fieldErrors?.message?.[0])
            })
          }}
        >
          {jobs.length > 0 && (
            <Field label="For a job (optional)" htmlFor="invite-job" hint="Accepting adds them to this job’s applicants">
              <SimpleSelect id="invite-job" value={jobId} onChange={setJobId} options={jobs} allowClear="No specific job" />
            </Field>
          )}
          <Field label="Message" htmlFor="invite-message" error={error} hint="Explain the opportunity. Candidates decide based on this.">
            <Textarea id="invite-message" rows={5} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} />
          </Field>
          <Button type="submit" disabled={busy || remaining <= 0}>
            {busy ? <Loader2 className="animate-spin" /> : <Send />} Send invitation
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

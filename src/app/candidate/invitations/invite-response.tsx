"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { Check, Loader2, ShieldOff, X } from "lucide-react"
import { ConfirmButton } from "@/components/confirm-button"
import { Button, buttonVariants } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { applyResult } from "@/lib/form"
import { acceptInviteAction, declineInviteAction, revokeInviteAction } from "../actions"

export function InviteResponse({ id, company, profileComplete }: { id: string; company: string; profileComplete: boolean }) {
  const [declining, setDeclining] = useState(false)
  const [reason, setReason] = useState("")
  const [pending, start] = useTransition()

  if (!profileComplete)
    return (
      <p className="text-sm">
        Complete your profile to accept.{" "}
        <Link href="/candidate/profile" className={buttonVariants({ variant: "link", className: "h-auto p-0" })}>Finish profile</Link>
      </p>
    )

  if (declining)
    return (
      <div className="grid gap-2">
        <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional note to the employer, e.g. “Not looking to relocate”" aria-label="Reason for declining" maxLength={300} />
        <div className="flex gap-2">
          <Button variant="destructive" size="sm" disabled={pending} onClick={() => start(async () => void applyResult(await declineInviteAction(id, reason)))}>
            {pending && <Loader2 className="animate-spin" />} Decline invitation
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDeclining(false)}>Cancel</Button>
        </div>
      </div>
    )

  return (
    <div className="flex flex-wrap gap-2">
      <ConfirmButton
        variant="default"
        size="default"
        title={`Share your profile with ${company}?`}
        description="They’ll see your name, contact details, employers and resume. You can revoke access at any time."
        confirmLabel="Accept and share"
        action={() => acceptInviteAction(id)}
      >
        <Check /> Accept
      </ConfirmButton>
      <Button variant="outline" onClick={() => setDeclining(true)}><X /> Decline</Button>
    </div>
  )
}

export function RevokeButton({ id, company }: { id: string; company: string }) {
  return (
    <ConfirmButton
      variant="ghost"
      destructive
      title={`Revoke ${company}’s access?`}
      description="They will no longer see your profile or resume, and your applications to their jobs will be withdrawn."
      confirmLabel="Revoke access"
      action={() => revokeInviteAction(id)}
    >
      <ShieldOff /> Revoke access
    </ConfirmButton>
  )
}

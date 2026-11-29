"use client"

import { ConfirmButton } from "@/components/confirm-button"
import { withdrawAction } from "../actions"

export function WithdrawButton({ id }: { id: string }) {
  return (
    <ConfirmButton
      variant="ghost"
      title="Withdraw this application?"
      description="The employer will no longer see your full profile through this application. You can apply again while the job is open."
      confirmLabel="Withdraw"
      destructive
      action={() => withdrawAction(id)}
    >
      Withdraw
    </ConfirmButton>
  )
}

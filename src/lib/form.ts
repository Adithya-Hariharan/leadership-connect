"use client"

import type { FieldValues, Path, UseFormSetError } from "react-hook-form"
import { toast } from "sonner"
import type { ActionResult } from "@/lib/validation"

/** Pushes a failed server ActionResult into react-hook-form errors and shows a toast. */
export function applyResult<T extends FieldValues>(result: ActionResult<unknown>, setError?: UseFormSetError<T>) {
  if (result.ok) {
    if (result.message) toast.success(result.message)
    return true
  }
  if (result.fieldErrors && setError) {
    for (const [field, messages] of Object.entries(result.fieldErrors)) {
      if (messages?.[0]) setError(field as Path<T>, { message: messages[0] })
    }
  }
  toast.error(result.error)
  return false
}

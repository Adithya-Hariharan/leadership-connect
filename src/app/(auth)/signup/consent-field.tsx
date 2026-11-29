"use client"

import Link from "next/link"
import { type Control, Controller, type FieldValues, type Path } from "react-hook-form"
import { Checkbox } from "@/components/ui/checkbox"

export function ConsentField<T extends FieldValues>({ control, error }: { control: Control<T>; error?: string }) {
  return (
    <Controller
      control={control}
      name={"consent" as Path<T>}
      render={({ field }) => (
        <div className="grid gap-1.5">
          <label className="flex items-start gap-3 text-sm leading-snug">
            <Checkbox
              id="consent"
              checked={field.value === true}
              onCheckedChange={(v) => field.onChange(v === true)}
              className="mt-0.5"
              aria-invalid={!!error}
            />
            <span>
              I agree to the{" "}
              <Link href="/terms" target="_blank" className="font-medium text-primary underline underline-offset-2">
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/privacy" target="_blank" className="font-medium text-primary underline underline-offset-2">
                Privacy Policy
              </Link>
              , and consent to my data being processed as described there.
            </span>
          </label>
          {error && <p className="text-xs font-medium text-destructive" role="alert">{error}</p>}
        </div>
      )}
    />
  )
}

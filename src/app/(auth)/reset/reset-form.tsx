"use client"

import { useTransition } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import type { z } from "zod"
import { Loader2 } from "lucide-react"
import { Field } from "@/components/field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { applyResult } from "@/lib/form"
import { resetPasswordSchema } from "@/lib/validation"
import { resetPasswordAction } from "../actions"

type Values = z.infer<typeof resetPasswordSchema>

export function ResetForm({ token }: { token: string }) {
  const [pending, start] = useTransition()
  const { register, handleSubmit, setError, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token },
  })
  const onSubmit = (values: Values) =>
    start(async () => {
      const result = await resetPasswordAction(values)
      if (result) applyResult(result, setError)
    })
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="mt-8 grid gap-4" noValidate>
      <input type="hidden" {...register("token")} />
      <Field label="New password" htmlFor="password" error={errors.password?.message} hint="8+ characters with a letter and a number">
        <Input id="password" type="password" autoComplete="new-password" {...register("password")} aria-invalid={!!errors.password} />
      </Field>
      <Field label="Confirm password" htmlFor="confirm" error={errors.confirm?.message}>
        <Input id="confirm" type="password" autoComplete="new-password" {...register("confirm")} aria-invalid={!!errors.confirm} />
      </Field>
      <Button type="submit" size="lg" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        Update password
      </Button>
    </form>
  )
}

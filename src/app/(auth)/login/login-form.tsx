"use client"

import { useTransition } from "react"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import type { z } from "zod"
import { Loader2 } from "lucide-react"
import { Field } from "@/components/field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { applyResult } from "@/lib/form"
import { loginSchema } from "@/lib/validation"
import { loginAction } from "../actions"

type Values = z.infer<typeof loginSchema>

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const [pending, start] = useTransition()
  const { register, handleSubmit, setError, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(loginSchema),
  })
  const onSubmit = (values: Values) =>
    start(async () => {
      const result = await loginAction(values, callbackUrl)
      if (result) applyResult(result, setError)
    })

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="mt-8 grid gap-4" noValidate>
      <Field label="User ID or email" htmlFor="identifier" error={errors.identifier?.message}>
        <Input id="identifier" autoComplete="username" autoFocus {...register("identifier")} aria-invalid={!!errors.identifier} />
      </Field>
      <Field label="Password" htmlFor="password" error={errors.password?.message}>
        <Input id="password" type="password" autoComplete="current-password" {...register("password")} aria-invalid={!!errors.password} />
      </Field>
      <Link href="/forgot" className="-mt-2 justify-self-end text-sm text-muted-foreground hover:text-foreground">
        Forgot user ID or password?
      </Link>
      <Button type="submit" size="lg" className="mt-2" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        Sign in
      </Button>
    </form>
  )
}

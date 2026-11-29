"use client"

import { useTransition } from "react"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowLeft, Loader2 } from "lucide-react"
import { Field } from "@/components/field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { applyResult } from "@/lib/form"
import { type CandidateSignup, candidateSignupSchema } from "@/lib/validation"
import { signupCandidateAction } from "../../actions"
import { ConsentField } from "../consent-field"

export default function CandidateSignupPage() {
  const [pending, start] = useTransition()
  const { register, handleSubmit, setError, control, formState: { errors } } = useForm<CandidateSignup>({
    resolver: zodResolver(candidateSignupSchema),
  })
  const onSubmit = (values: CandidateSignup) =>
    start(async () => {
      const result = await signupCandidateAction(values)
      if (result) applyResult(result, setError)
    })

  return (
    <>
      <Link href="/signup" className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back
      </Link>
      <h1 className="text-3xl font-semibold">Candidate sign up</h1>
      <p className="mt-2 text-sm text-muted-foreground">You’ll complete your leadership profile next.</p>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 grid gap-4" noValidate>
        <Field label="Full name" htmlFor="fullName" error={errors.fullName?.message}>
          <Input id="fullName" autoComplete="name" {...register("fullName")} aria-invalid={!!errors.fullName} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="User ID" htmlFor="username" error={errors.username?.message} hint="Used to sign in">
            <Input id="username" autoComplete="username" {...register("username")} aria-invalid={!!errors.username} />
          </Field>
          <Field label="Email" htmlFor="email" error={errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" {...register("email")} aria-invalid={!!errors.email} />
          </Field>
        </div>
        <Field label="Password" htmlFor="password" error={errors.password?.message} hint="8+ characters with a letter and a number">
          <Input id="password" type="password" autoComplete="new-password" {...register("password")} aria-invalid={!!errors.password} />
        </Field>
        <ConsentField control={control} error={errors.consent?.message} />
        <Button type="submit" size="lg" className="mt-2" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          Create account
        </Button>
      </form>
    </>
  )
}

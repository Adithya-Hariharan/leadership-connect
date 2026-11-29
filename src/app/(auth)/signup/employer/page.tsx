"use client"

import { useTransition } from "react"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowLeft, Loader2 } from "lucide-react"
import { Field } from "@/components/field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { applyResult } from "@/lib/form"
import { type EmployerSignup, employerSignupSchema } from "@/lib/validation"
import { signupEmployerAction } from "../../actions"
import { ConsentField } from "../consent-field"

export default function EmployerSignupPage() {
  const [pending, start] = useTransition()
  const { register, handleSubmit, setError, control, formState: { errors } } = useForm<EmployerSignup>({
    resolver: zodResolver(employerSignupSchema),
  })
  const onSubmit = (values: EmployerSignup) =>
    start(async () => {
      const result = await signupEmployerAction(values)
      if (result) applyResult(result, setError)
    })

  return (
    <>
      <Link href="/signup" className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back
      </Link>
      <h1 className="text-3xl font-semibold">Employer sign up</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Every company is verified by our team before it can search candidates.
      </p>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 grid gap-4" noValidate>
        <Field label="Company name" htmlFor="companyName" error={errors.companyName?.message}>
          <Input id="companyName" autoComplete="organization" {...register("companyName")} aria-invalid={!!errors.companyName} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="GSTIN or CIN" htmlFor="gstOrCin" error={errors.gstOrCin?.message}>
            <Input id="gstOrCin" className="uppercase" {...register("gstOrCin")} aria-invalid={!!errors.gstOrCin} />
          </Field>
          <Field label="Website (optional)" htmlFor="website" error={errors.website?.message}>
            <Input id="website" type="url" placeholder="https://" {...register("website")} aria-invalid={!!errors.website} />
          </Field>
          <Field label="Contact person" htmlFor="contactName" error={errors.contactName?.message}>
            <Input id="contactName" autoComplete="name" {...register("contactName")} aria-invalid={!!errors.contactName} />
          </Field>
          <Field label="Contact phone" htmlFor="contactPhone" error={errors.contactPhone?.message}>
            <Input id="contactPhone" type="tel" autoComplete="tel" {...register("contactPhone")} aria-invalid={!!errors.contactPhone} />
          </Field>
        </div>
        <Separator className="my-1" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="User ID" htmlFor="username" error={errors.username?.message} hint="Used to sign in">
            <Input id="username" autoComplete="username" {...register("username")} aria-invalid={!!errors.username} />
          </Field>
          <Field label="Work email" htmlFor="email" error={errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" {...register("email")} aria-invalid={!!errors.email} />
          </Field>
        </div>
        <Field label="Password" htmlFor="password" error={errors.password?.message} hint="8+ characters with a letter and a number">
          <Input id="password" type="password" autoComplete="new-password" {...register("password")} aria-invalid={!!errors.password} />
        </Field>
        <ConsentField control={control} error={errors.consent?.message} />
        <Button type="submit" size="lg" className="mt-2" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          Register company
        </Button>
      </form>
    </>
  )
}

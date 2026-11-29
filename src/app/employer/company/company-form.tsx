"use client"

import { useTransition } from "react"
import type { EmployerStatus } from "@prisma/client"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { Field } from "@/components/field"
import { type Option, SimpleSelect } from "@/components/simple-select"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { applyResult } from "@/lib/form"
import { COMPANY_SIZE_LABELS } from "@/lib/labels"
import { type CompanyProfile, companyProfileSchema } from "@/lib/validation"
import { updateCompanyAction } from "../actions"

const SIZES = Object.entries(COMPANY_SIZE_LABELS).map(([value, label]) => ({ value, label }))

export function CompanyForm({ initial, industries, status }: { initial: CompanyProfile; industries: Option[]; status: EmployerStatus }) {
  const [pending, start] = useTransition()
  const { register, control, handleSubmit, setError, formState: { errors } } = useForm<CompanyProfile>({
    resolver: zodResolver(companyProfileSchema),
    defaultValues: initial,
  })
  const locked = status === "SUSPENDED"
  const onSubmit = (values: CompanyProfile) => start(async () => void applyResult(await updateCompanyAction(values), setError))

  return (
    <Card className="max-w-3xl">
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
          <fieldset disabled={locked} className="contents">
            <Field label="Company name" htmlFor="companyName" error={errors.companyName?.message} className="sm:col-span-2">
              <Input id="companyName" {...register("companyName")} aria-invalid={!!errors.companyName} />
            </Field>
            <Field label="GSTIN or CIN" htmlFor="gstOrCin" error={errors.gstOrCin?.message}>
              <Input id="gstOrCin" className="uppercase" {...register("gstOrCin")} aria-invalid={!!errors.gstOrCin} />
            </Field>
            <Field label="Website" htmlFor="website" error={errors.website?.message}>
              <Input id="website" type="url" placeholder="https://" {...register("website")} aria-invalid={!!errors.website} />
            </Field>
            <Field label="Industry" htmlFor="industryId">
              <Controller control={control} name="industryId" render={({ field }) => (
                <SimpleSelect id="industryId" value={field.value} onChange={field.onChange} options={industries} placeholder="Select industry" />
              )} />
            </Field>
            <Field label="Company size" htmlFor="companySize">
              <Controller control={control} name="companySize" render={({ field }) => (
                <SimpleSelect id="companySize" value={field.value} onChange={(v) => field.onChange(v || undefined)} options={SIZES} placeholder="Select size" />
              )} />
            </Field>
            <Field label="Contact person" htmlFor="contactName" error={errors.contactName?.message}>
              <Input id="contactName" {...register("contactName")} aria-invalid={!!errors.contactName} />
            </Field>
            <Field label="Contact phone" htmlFor="contactPhone" error={errors.contactPhone?.message}>
              <Input id="contactPhone" type="tel" {...register("contactPhone")} aria-invalid={!!errors.contactPhone} />
            </Field>
            <Button type="submit" disabled={pending || locked} className="sm:justify-self-start">
              {pending && <Loader2 className="animate-spin" />}
              {status === "REJECTED" ? "Save and resubmit" : "Save"}
            </Button>
          </fieldset>
        </form>
      </CardContent>
    </Card>
  )
}

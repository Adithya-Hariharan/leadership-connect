"use client"

import { useTransition } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { Field } from "@/components/field"
import { SimpleSelect } from "@/components/simple-select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { applyResult } from "@/lib/form"
import { REVENUE_BAND_LABELS } from "@/lib/labels"
import { type CareerInput, careerSchema } from "@/lib/profile-schemas"
import type { MasterOptions } from "@/server/masters"
import { updateCareerAction } from "../actions"
import { SectionCard, req } from "./section-card"

type Values = { [K in keyof CareerInput]-?: string }
const BANDS = Object.entries(REVENUE_BAND_LABELS).map(([value, label]) => ({ value, label }))

export function CareerForm({ initial, options, required }: { initial: Values; options: MasterOptions; required: Set<string> }) {
  const [pending, start] = useTransition()
  const { register, control, handleSubmit, setError, formState: { errors, isDirty }, reset } = useForm<Values>({
    resolver: zodResolver(careerSchema) as never,
    defaultValues: initial,
  })
  const onSubmit = (v: Values) =>
    start(async () => {
      if (applyResult(await updateCareerAction(v), setError)) reset(undefined, { keepValues: true })
    })
  const num = (name: keyof Values, label: React.ReactNode, hint?: string, step = "1") => (
    <Field label={label} htmlFor={name} error={errors[name]?.message} hint={hint}>
      <Input id={name} type="number" inputMode="decimal" min={0} step={step} {...register(name)} aria-invalid={!!errors[name]} />
    </Field>
  )
  const select = (name: "industryId" | "functionId" | "departmentId" | "revenueBand", label: React.ReactNode, opts: { value: string; label: string }[]) => (
    <Field label={label} htmlFor={name} error={errors[name]?.message}>
      <Controller control={control} name={name} render={({ field }) => (
        <SimpleSelect id={name} value={field.value} onChange={field.onChange} options={opts} />
      )} />
    </Field>
  )

  return (
    <SectionCard id="career" title="Leadership snapshot" description="These metrics drive how employers find you. They appear in your anonymous summary.">
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-3" noValidate>
        {select("industryId", req(required, "industryId", "Industry"), options.industries)}
        {select("functionId", req(required, "functionId", "Function"), options.functions)}
        {select("departmentId", req(required, "departmentId", "Department"), options.departments)}
        {num("experienceYears", req(required, "totalExperienceMonths", "Experience (years)"))}
        {num("experienceMonths", "+ months")}
        {num("noticePeriodDays", req(required, "noticePeriodDays", "Notice period (days)"))}
        {num("teamDirect", req(required, "teamDirect", "Direct reports"))}
        {num("teamIndirect", req(required, "teamIndirect", "Indirect team size"), "Everyone in your organisation")}
        {select("revenueBand", req(required, "revenueBand", "Revenue / turnover handled"), BANDS)}
        <Field label={req(required, "spanOfControl", "Span of control / region managed")} htmlFor="spanOfControl" error={errors.spanOfControl?.message} className="sm:col-span-3" hint="e.g. “Pan-India, 14 states, 6 plants” or “APAC excluding Japan”">
          <Input id="spanOfControl" {...register("spanOfControl")} />
        </Field>
        <Separator className="sm:col-span-3" />
        {num("currentCtcLakhs", req(required, "currentCtcLakhs", "Current CTC (₹ lakhs)"), "Shown to employers as a band only", "0.1")}
        {num("expectedCtcLakhs", req(required, "expectedCtcLakhs", "Expected CTC (₹ lakhs)"), undefined, "0.1")}
        <div className="flex items-end">
          <Button type="submit" disabled={pending || !isDirty}>
            {pending && <Loader2 className="animate-spin" />} Save leadership details
          </Button>
        </div>
      </form>
    </SectionCard>
  )
}

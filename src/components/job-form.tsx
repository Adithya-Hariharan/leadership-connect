"use client"

import { useTransition } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, Send } from "lucide-react"
import { Field } from "@/components/field"
import { type Option, SimpleSelect } from "@/components/simple-select"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { applyResult } from "@/lib/form"
import { type JobInput, jobSchema } from "@/lib/job-schema"
import type { ActionResult } from "@/lib/validation"

export type JobFormValues = { [K in keyof JobInput]-?: K extends "isConfidential" ? boolean : string }

export const EMPTY_JOB: JobFormValues = {
  title: "", description: "", location: "", minExperienceYears: "", maxExperienceYears: "", ctcMinLakhs: "", ctcMaxLakhs: "",
  industryId: "", functionId: "", departmentId: "", isConfidential: false, questionnaireId: "",
}

type Options = { industries: Option[]; functions: Option[]; departments: Option[]; questionnaires: Option[] }

/**
 * `onSubmit(values, publish)` runs the server action. Employers get "Save draft" + "Publish";
 * `mode="edit-live"` (an already active job) and admins get a single "Save".
 */
export function JobForm({
  initial,
  options,
  mode,
  onSubmit,
}: {
  initial: JobFormValues
  options: Options
  mode: "new" | "draft" | "edit-live" | "admin"
  onSubmit: (values: JobFormValues, publish: boolean) => Promise<ActionResult<unknown> | void>
}) {
  const [pending, start] = useTransition()
  const { register, control, handleSubmit, setError, formState: { errors } } = useForm<JobFormValues>({
    resolver: zodResolver(jobSchema) as never,
    defaultValues: initial,
  })
  const submit = (publish: boolean) =>
    handleSubmit((v) =>
      start(async () => {
        const result = await onSubmit(v, publish)
        if (result) applyResult(result, setError)
      }),
    )
  const select = (name: "industryId" | "functionId" | "departmentId" | "questionnaireId", label: string, opts: Option[], clear?: string) => (
    <Field label={label} htmlFor={name} error={errors[name]?.message}>
      <Controller control={control} name={name} render={({ field }) => (
        <SimpleSelect id={name} value={field.value} onChange={field.onChange} options={opts} allowClear={clear} />
      )} />
    </Field>
  )

  return (
    <Card className="max-w-4xl">
      <CardContent>
        <form className="grid gap-5 sm:grid-cols-6" noValidate onSubmit={(e) => e.preventDefault()}>
          <Field label="Job title" htmlFor="title" error={errors.title?.message} className="sm:col-span-4">
            <Input id="title" placeholder="e.g. Chief Financial Officer" {...register("title")} aria-invalid={!!errors.title} />
          </Field>
          <Field label="Location" htmlFor="location" error={errors.location?.message} className="sm:col-span-2">
            <Input id="location" placeholder="e.g. Mumbai / Hybrid" {...register("location")} aria-invalid={!!errors.location} />
          </Field>
          <Field label="Role description" htmlFor="description" error={errors.description?.message} className="sm:col-span-6" hint="Mandate, reporting line, team, key outcomes for the first 12 months.">
            <Textarea id="description" rows={8} {...register("description")} aria-invalid={!!errors.description} />
          </Field>
          <div className="grid gap-5 sm:col-span-6 sm:grid-cols-3">
            {select("industryId", "Industry", options.industries)}
            {select("functionId", "Function", options.functions)}
            {select("departmentId", "Department", options.departments)}
          </div>
          <Field label="Min experience (yrs)" htmlFor="minExperienceYears" error={errors.minExperienceYears?.message} className="sm:col-span-3 lg:col-span-1">
            <Input id="minExperienceYears" type="number" min={0} {...register("minExperienceYears")} />
          </Field>
          <Field label="Max experience (yrs)" htmlFor="maxExperienceYears" error={errors.maxExperienceYears?.message} className="sm:col-span-3 lg:col-span-1">
            <Input id="maxExperienceYears" type="number" min={0} {...register("maxExperienceYears")} />
          </Field>
          <Field label="CTC from (₹ lakhs)" htmlFor="ctcMinLakhs" error={errors.ctcMinLakhs?.message} className="sm:col-span-3 lg:col-span-2">
            <Input id="ctcMinLakhs" type="number" min={0} step="0.1" {...register("ctcMinLakhs")} />
          </Field>
          <Field label="CTC to (₹ lakhs)" htmlFor="ctcMaxLakhs" error={errors.ctcMaxLakhs?.message} className="sm:col-span-3 lg:col-span-2">
            <Input id="ctcMaxLakhs" type="number" min={0} step="0.1" {...register("ctcMaxLakhs")} />
          </Field>
          {options.questionnaires.length > 0 && (
            <div className="sm:col-span-3">{select("questionnaireId", "Screening questionnaire", options.questionnaires, "No questionnaire")}</div>
          )}
          <Controller control={control} name="isConfidential" render={({ field }) => (
            <label className="flex items-start gap-3 rounded-lg border p-3 text-sm sm:col-span-6">
              <Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Confidential posting" className="mt-0.5" />
              <span>
                <span className="font-medium">Confidential posting</span>
                <span className="block text-muted-foreground">Hide your company name. Candidates see only your industry and company size.</span>
              </span>
            </label>
          )} />
          <div className="flex flex-wrap gap-2 sm:col-span-6">
            {mode === "new" || mode === "draft" ? (
              <>
                <Button type="button" disabled={pending} onClick={submit(true)}>
                  {pending ? <Loader2 className="animate-spin" /> : <Send />} Publish for 30 days
                </Button>
                <Button type="button" variant="outline" disabled={pending} onClick={submit(false)}>Save draft</Button>
              </>
            ) : (
              <Button type="button" disabled={pending} onClick={submit(false)}>
                {pending && <Loader2 className="animate-spin" />} Save changes
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

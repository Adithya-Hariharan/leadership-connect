"use client"

import { useTransition } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { Field } from "@/components/field"
import { TagInput } from "@/components/tag-input"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { applyResult } from "@/lib/form"
import { type PersonalInput, personalSchema } from "@/lib/profile-schemas"
import { updatePersonalAction } from "../actions"
import { SectionCard, req } from "./section-card"

const CITIES = ["Mumbai", "Bengaluru", "Delhi NCR", "Hyderabad", "Chennai", "Pune", "Kolkata", "Dubai", "Singapore"]
const LANGS = ["English", "Hindi", "Tamil", "Telugu", "Kannada", "Marathi", "Bengali", "Gujarati"]

type Values = { [K in keyof PersonalInput]-?: K extends "preferredLocations" | "languages" ? string[] : string }

export function PersonalForm({ initial, required }: { initial: Values; required: Set<string> }) {
  const [pending, start] = useTransition()
  const { register, control, handleSubmit, setError, formState: { errors, isDirty }, reset } = useForm<Values>({
    // Schema output differs from the string-based form values; validation is what matters here
    resolver: zodResolver(personalSchema) as never,
    defaultValues: initial,
  })
  const onSubmit = (v: Values) =>
    start(async () => {
      if (applyResult(await updatePersonalAction(v), setError)) reset(undefined, { keepValues: true })
    })

  return (
    <SectionCard id="personal" title="Personal details" description="Your name, phone and date of birth are never shown to employers before you accept.">
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Full name" htmlFor="fullName" error={errors.fullName?.message}>
          <Input id="fullName" {...register("fullName")} aria-invalid={!!errors.fullName} />
        </Field>
        <Field label={req(required, "phone", "Phone")} htmlFor="phone" error={errors.phone?.message}>
          <Input id="phone" type="tel" {...register("phone")} aria-invalid={!!errors.phone} />
        </Field>
        <Field label={req(required, "dateOfBirth", "Date of birth")} htmlFor="dateOfBirth" error={errors.dateOfBirth?.message} hint="Used for records only. Age is never shown to employers.">
          <Input id="dateOfBirth" type="date" {...register("dateOfBirth")} aria-invalid={!!errors.dateOfBirth} />
        </Field>
        <Field label={req(required, "currentLocation", "Current location")} htmlFor="currentLocation" error={errors.currentLocation?.message}>
          <Input id="currentLocation" list="cities" {...register("currentLocation")} />
          <datalist id="cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label={req(required, "headline", "Professional headline")} htmlFor="headline" error={errors.headline?.message} className="sm:col-span-2" hint="e.g. “CFO who has led two IPOs in consumer tech”">
          <Input id="headline" {...register("headline")} />
        </Field>
        <Field label={req(required, "summary", "Executive summary")} htmlFor="summary" error={errors.summary?.message} className="sm:col-span-2" hint="Don’t mention employer names here. This text appears in your anonymous summary.">
          <Textarea id="summary" rows={4} {...register("summary")} />
        </Field>
        <Field label={req(required, "preferredLocations", "Preferred locations")} htmlFor="preferredLocations" error={errors.preferredLocations?.message}>
          <Controller control={control} name="preferredLocations" render={({ field }) => (
            <TagInput id="preferredLocations" value={field.value} onChange={field.onChange} placeholder="Type and press Enter" suggestions={CITIES} max={10} />
          )} />
        </Field>
        <Field label={req(required, "languages", "Languages known")} htmlFor="languages" error={errors.languages?.message}>
          <Controller control={control} name="languages" render={({ field }) => (
            <TagInput id="languages" value={field.value} onChange={field.onChange} placeholder="Type and press Enter" suggestions={LANGS} max={15} />
          )} />
        </Field>
        <Button type="submit" disabled={pending || !isDirty} className="sm:justify-self-start">
          {pending && <Loader2 className="animate-spin" />} Save personal details
        </Button>
      </form>
    </SectionCard>
  )
}

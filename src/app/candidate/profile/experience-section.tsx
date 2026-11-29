"use client"

import { useState, useTransition } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { format } from "date-fns"
import { Briefcase, Loader2, Pencil, Plus, Trash2 } from "lucide-react"
import { ConfirmButton } from "@/components/confirm-button"
import { Field } from "@/components/field"
import { type Option, SimpleSelect } from "@/components/simple-select"
import { EmptyState } from "@/components/stat-card"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { applyResult } from "@/lib/form"
import { COMPANY_SIZE_LABELS } from "@/lib/labels"
import { experienceSchema } from "@/lib/profile-schemas"
import { deleteExperienceAction, saveExperienceAction } from "../actions"
import { SectionCard } from "./section-card"

type Row = {
  id?: string
  company: string
  designation: string
  companyIndustryId: string
  companyIndustry?: string | null
  companySize: string
  startMonth: string
  endMonth: string
  isCurrent: boolean
}
const EMPTY: Row = { company: "", designation: "", companyIndustryId: "", companySize: "", startMonth: "", endMonth: "", isCurrent: false }
const SIZES = Object.entries(COMPANY_SIZE_LABELS).map(([value, label]) => ({ value, label }))
const pretty = (m: string) => (m ? format(new Date(`${m}-01`), "MMM yyyy") : "")

export function ExperienceSection({ rows, industries }: { rows: Row[]; industries: Option[] }) {
  const [editing, setEditing] = useState<Row | null>(null)
  return (
    <SectionCard
      id="experience"
      title="Work experience"
      description="Company names are hidden from employers until you accept. They see the industry and company size instead."
      action={<Button size="sm" variant="outline" onClick={() => setEditing(EMPTY)}><Plus /> Add role</Button>}
    >
      {rows.length === 0 ? (
        <EmptyState title="No roles yet" body="Add your current and most significant previous roles." />
      ) : (
        <ol className="relative grid gap-5 border-l pl-6">
          {rows.map((r) => (
            <li key={r.id} className="relative" data-testid="experience-row">
              <span className="absolute top-1 -left-[31px] grid size-4 place-items-center rounded-full border-2 border-background bg-primary" />
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{r.designation}</p>
                  <p className="text-sm">{r.company}</p>
                  <p className="text-xs text-muted-foreground">
                    {pretty(r.startMonth)} – {r.isCurrent ? "Present" : pretty(r.endMonth)}
                    {r.companyIndustry && ` · ${r.companyIndustry}`}
                    {r.companySize && ` · ${COMPANY_SIZE_LABELS[r.companySize as keyof typeof COMPANY_SIZE_LABELS]}`}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button size="icon-sm" variant="ghost" aria-label={`Edit ${r.designation}`} onClick={() => setEditing(r)}><Pencil /></Button>
                  <ConfirmButton size="icon-sm" variant="ghost" destructive title="Remove this role?" confirmLabel="Remove" action={() => deleteExperienceAction(r.id!)}>
                    <Trash2 aria-label={`Remove ${r.designation}`} />
                  </ConfirmButton>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Briefcase className="size-4" /> {editing?.id ? "Edit role" : "Add role"}</DialogTitle>
          </DialogHeader>
          {editing && <ExperienceForm initial={editing} industries={industries} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </SectionCard>
  )
}

function ExperienceForm({ initial, industries, onDone }: { initial: Row; industries: Option[]; onDone: () => void }) {
  const [pending, start] = useTransition()
  const { register, control, handleSubmit, setError, watch, formState: { errors } } = useForm<Row>({
    resolver: zodResolver(experienceSchema) as never,
    defaultValues: initial,
  })
  const isCurrent = watch("isCurrent")
  const onSubmit = (v: Row) =>
    start(async () => {
      if (applyResult(await saveExperienceAction({ ...v, id: initial.id }), setError)) onDone()
    })
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Designation" htmlFor="designation" error={errors.designation?.message}>
        <Input id="designation" {...register("designation")} aria-invalid={!!errors.designation} />
      </Field>
      <Field label="Company" htmlFor="company" error={errors.company?.message} hint="Hidden until you accept an invitation">
        <Input id="company" {...register("company")} aria-invalid={!!errors.company} />
      </Field>
      <Field label="Company industry" htmlFor="companyIndustryId">
        <Controller control={control} name="companyIndustryId" render={({ field }) => (
          <SimpleSelect id="companyIndustryId" value={field.value} onChange={field.onChange} options={industries} />
        )} />
      </Field>
      <Field label="Company size" htmlFor="companySize">
        <Controller control={control} name="companySize" render={({ field }) => (
          <SimpleSelect id="companySize" value={field.value} onChange={field.onChange} options={SIZES} />
        )} />
      </Field>
      <Field label="Start month" htmlFor="startMonth" error={errors.startMonth?.message}>
        <Input id="startMonth" type="month" {...register("startMonth")} aria-invalid={!!errors.startMonth} />
      </Field>
      <Field label="End month" htmlFor="endMonth" error={errors.endMonth?.message}>
        <Input id="endMonth" type="month" disabled={isCurrent} {...register("endMonth")} aria-invalid={!!errors.endMonth} />
      </Field>
      <Controller control={control} name="isCurrent" render={({ field }) => (
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} /> I currently work here
        </label>
      )} />
      <Button type="submit" disabled={pending} className="sm:col-span-2 sm:justify-self-end">
        {pending && <Loader2 className="animate-spin" />} Save role
      </Button>
    </form>
  )
}

"use client"

import { useState, useTransition } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { GraduationCap, Loader2, Pencil, Plus, Trash2 } from "lucide-react"
import { ConfirmButton } from "@/components/confirm-button"
import { Field } from "@/components/field"
import { EmptyState } from "@/components/stat-card"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { applyResult } from "@/lib/form"
import { educationSchema } from "@/lib/profile-schemas"
import { deleteEducationAction, saveEducationAction } from "../actions"
import { SectionCard } from "./section-card"

type Row = { id?: string; qualification: string; specialization: string; university: string; passingYear: string }
const EMPTY: Row = { qualification: "", specialization: "", university: "", passingYear: "" }

export function EducationSection({ rows }: { rows: Row[] }) {
  const [editing, setEditing] = useState<Row | null>(null)
  return (
    <SectionCard
      id="education"
      title="Education"
      action={<Button size="sm" variant="outline" onClick={() => setEditing(EMPTY)}><Plus /> Add qualification</Button>}
    >
      {rows.length === 0 ? (
        <EmptyState title="No qualifications yet" body="Add your degrees with university and passing year." />
      ) : (
        <ul className="grid gap-3">
          {rows.map((r) => (
            <li key={r.id} className="flex items-start justify-between gap-3 rounded-lg border p-3" data-testid="education-row">
              <div className="flex gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-primary"><GraduationCap className="size-4" /></span>
                <div>
                  <p className="font-semibold">{r.qualification}{r.specialization && `, ${r.specialization}`}</p>
                  <p className="text-sm text-muted-foreground">{r.university} · {r.passingYear}</p>
                </div>
              </div>
              <div className="flex gap-1">
                <Button size="icon-sm" variant="ghost" aria-label={`Edit ${r.qualification}`} onClick={() => setEditing(r)}><Pencil /></Button>
                <ConfirmButton size="icon-sm" variant="ghost" destructive title="Remove this qualification?" confirmLabel="Remove" action={() => deleteEducationAction(r.id!)}>
                  <Trash2 aria-label={`Remove ${r.qualification}`} />
                </ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing?.id ? "Edit qualification" : "Add qualification"}</DialogTitle></DialogHeader>
          {editing && <EducationForm initial={editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </SectionCard>
  )
}

function EducationForm({ initial, onDone }: { initial: Row; onDone: () => void }) {
  const [pending, start] = useTransition()
  const { register, handleSubmit, setError, formState: { errors } } = useForm<Row>({
    resolver: zodResolver(educationSchema) as never,
    defaultValues: initial,
  })
  const onSubmit = (v: Row) =>
    start(async () => {
      if (applyResult(await saveEducationAction({ ...v, id: initial.id }), setError)) onDone()
    })
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Qualification" htmlFor="qualification" error={errors.qualification?.message} hint="e.g. MBA, B.Tech, CA">
        <Input id="qualification" {...register("qualification")} aria-invalid={!!errors.qualification} />
      </Field>
      <Field label="Specialisation" htmlFor="specialization" error={errors.specialization?.message}>
        <Input id="specialization" {...register("specialization")} />
      </Field>
      <Field label="University / institute" htmlFor="university" error={errors.university?.message}>
        <Input id="university" {...register("university")} aria-invalid={!!errors.university} />
      </Field>
      <Field label="Passing year" htmlFor="passingYear" error={errors.passingYear?.message}>
        <Input id="passingYear" type="number" inputMode="numeric" {...register("passingYear")} aria-invalid={!!errors.passingYear} />
      </Field>
      <Button type="submit" disabled={pending} className="sm:col-span-2 sm:justify-self-end">
        {pending && <Loader2 className="animate-spin" />} Save qualification
      </Button>
    </form>
  )
}

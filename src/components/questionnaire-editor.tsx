"use client"

import { useState, useTransition } from "react"
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from "lucide-react"
import { Field } from "@/components/field"
import { SimpleSelect } from "@/components/simple-select"
import { TagInput } from "@/components/tag-input"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { applyResult } from "@/lib/form"
import type { ActionResult } from "@/lib/validation"

type QType = "TEXT" | "YES_NO" | "SINGLE_CHOICE"
export type EditorQuestion = { text: string; type: QType; options: string[]; required: boolean }
const TYPES = [
  { value: "TEXT", label: "Short answer" },
  { value: "YES_NO", label: "Yes / No" },
  { value: "SINGLE_CHOICE", label: "Multiple choice" },
]
const blank = (): EditorQuestion => ({ text: "", type: "TEXT", options: [], required: true })

export function QuestionnaireEditor({
  initial,
  onSave,
}: {
  initial: { title: string; questions: EditorQuestion[] }
  onSave: (v: { title: string; questions: EditorQuestion[] }) => Promise<ActionResult<unknown> | void>
}) {
  const [title, setTitle] = useState(initial.title)
  const [questions, setQuestions] = useState<EditorQuestion[]>(initial.questions.length ? initial.questions : [blank()])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, start] = useTransition()

  const patch = (i: number, p: Partial<EditorQuestion>) => setQuestions(questions.map((q, j) => (j === i ? { ...q, ...p } : q)))
  const move = (i: number, d: -1 | 1) => {
    const next = [...questions]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    setQuestions(next)
  }

  return (
    <div className="grid max-w-3xl gap-4">
      <Field label="Questionnaire title" htmlFor="q-title" error={errors.title}>
        <Input id="q-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. CFO screening" />
      </Field>
      {questions.map((q, i) => (
        <Card key={i} className="gap-0 py-4" data-testid="question">
          <CardContent className="grid gap-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-muted-foreground">Q{i + 1}</span>
              <div className="flex-1" />
              <Button size="icon-sm" variant="ghost" aria-label={`Move question ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
              <Button size="icon-sm" variant="ghost" aria-label={`Move question ${i + 1} down`} disabled={i === questions.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
              <Button size="icon-sm" variant="ghost" aria-label={`Remove question ${i + 1}`} disabled={questions.length === 1} onClick={() => setQuestions(questions.filter((_, j) => j !== i))}><Trash2 /></Button>
            </div>
            <Field label="Question" htmlFor={`q-${i}`} error={errors[`questions.${i}.text`]}>
              <Input id={`q-${i}`} value={q.text} onChange={(e) => patch(i, { text: e.target.value })} />
            </Field>
            <div className="flex flex-wrap items-end gap-4">
              <Field label="Answer type" htmlFor={`q-${i}-type`} className="w-48">
                <SimpleSelect id={`q-${i}-type`} value={q.type} onChange={(v) => patch(i, { type: v as QType })} options={TYPES} />
              </Field>
              <label className="flex h-8 items-center gap-2 text-sm">
                <Switch checked={q.required} onCheckedChange={(required) => patch(i, { required })} aria-label={`Question ${i + 1} required`} /> Required
              </label>
            </div>
            {q.type === "SINGLE_CHOICE" && (
              <Field label="Options" htmlFor={`q-${i}-options`} error={errors[`questions.${i}.options`]} hint="Type an option and press Enter">
                <TagInput id={`q-${i}-options`} value={q.options} onChange={(options) => patch(i, { options })} max={10} />
              </Field>
            )}
          </CardContent>
        </Card>
      ))}
      {errors.questions && <p className="text-sm text-destructive">{errors.questions}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={questions.length >= 20} onClick={() => setQuestions([...questions, blank()])}><Plus /> Add question</Button>
        <Button
          disabled={pending}
          onClick={() =>
            start(async () => {
              setErrors({})
              const result = await onSave({ title, questions })
              if (!result) return
              applyResult(result)
              if (!result.ok && result.fieldErrors) {
                setErrors(Object.fromEntries(Object.entries(result.fieldErrors).map(([k, v]) => [k, v?.[0] ?? ""])))
              }
            })
          }
        >
          {pending && <Loader2 className="animate-spin" />} Save questionnaire
        </Button>
      </div>
    </div>
  )
}

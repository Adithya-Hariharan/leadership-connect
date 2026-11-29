"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { CircleCheck, Loader2, Lock, Send } from "lucide-react"
import { Field } from "@/components/field"
import { SimpleSelect } from "@/components/simple-select"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { applyResult } from "@/lib/form"
import { APPLICATION_STATUS_LABELS } from "@/lib/labels"
import { applyAction } from "../../actions"

type Q = { id: string; text: string; type: "TEXT" | "YES_NO" | "SINGLE_CHOICE"; options: string[]; required: boolean }

export function ApplyCard({
  jobId,
  questions,
  applied,
  missing,
}: {
  jobId: string
  questions: Q[]
  applied: keyof typeof APPLICATION_STATUS_LABELS | null
  missing: string[]
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [open, setOpen] = useState(false)
  const [pending, start] = useTransition()

  if (applied && applied !== "WITHDRAWN")
    return (
      <Card className="border-success/40" data-testid="apply-card">
        <CardContent className="flex items-center gap-3">
          <CircleCheck className="size-5 text-success" />
          <div>
            <p className="font-semibold">You’ve applied</p>
            <p className="text-sm text-muted-foreground">Status: {APPLICATION_STATUS_LABELS[applied]}</p>
          </div>
        </CardContent>
      </Card>
    )

  if (missing.length)
    return (
      <Card data-testid="apply-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Lock className="size-4" /> Complete your profile to apply</CardTitle>
          <CardDescription>Still needed: {missing.join(", ").toLowerCase()}.</CardDescription>
        </CardHeader>
        <CardContent><Link href="/candidate/profile" className={buttonVariants({ className: "w-full" })}>Complete profile</Link></CardContent>
      </Card>
    )

  const submit = () =>
    start(async () => {
      setErrors({})
      const result = await applyAction(jobId, answers)
      applyResult(result)
      if (!result.ok && result.fieldErrors) setErrors(Object.fromEntries(Object.entries(result.fieldErrors).map(([k, v]) => [k, v?.[0] ?? ""])))
    })

  return (
    <Card className="border-primary/30" data-testid="apply-card">
      <CardHeader>
        <CardTitle>Apply for this role</CardTitle>
        <CardDescription>Applying shares your full profile and resume with this employer only.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {questions.length > 0 && !open ? (
          <Button onClick={() => setOpen(true)}><Send /> Apply ({questions.length} screening question{questions.length === 1 ? "" : "s"})</Button>
        ) : (
          <>
            {questions.map((q, i) => (
              <Field key={q.id} label={`${i + 1}. ${q.text}${q.required ? " *" : ""}`} htmlFor={`a-${q.id}`} error={errors[q.id]}>
                {q.type === "TEXT" ? (
                  <Textarea id={`a-${q.id}`} rows={2} value={answers[q.id] ?? ""} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />
                ) : (
                  <SimpleSelect
                    id={`a-${q.id}`}
                    value={answers[q.id] ?? ""}
                    onChange={(v) => setAnswers({ ...answers, [q.id]: v })}
                    options={(q.type === "YES_NO" ? ["Yes", "No"] : q.options).map((o) => ({ value: o, label: o }))}
                  />
                )}
              </Field>
            ))}
            <Button onClick={submit} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : <Send />} Submit application
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  )
}

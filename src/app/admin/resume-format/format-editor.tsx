"use client"

import { useState, useTransition } from "react"
import { ArrowDown, ArrowUp, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Switch } from "@/components/ui/switch"
import { applyResult } from "@/lib/form"
import { PROFILE_FIELDS, RESUME_SECTIONS, type ResumeFormat } from "@/lib/profile-fields"
import { saveResumeFormatAction } from "../actions"

const LABEL = Object.fromEntries(RESUME_SECTIONS.map((s) => [s.key, s.label]))
const GROUPS = [...new Set(PROFILE_FIELDS.map((f) => f.section))]

export function FormatEditor({ initial }: { initial: ResumeFormat }) {
  const [fmt, setFmt] = useState(initial)
  const [pending, start] = useTransition()

  const move = (i: number, d: -1 | 1) => {
    const s = [...fmt.sections]
    ;[s[i], s[i + d]] = [s[i + d], s[i]]
    setFmt({ ...fmt, sections: s })
  }
  const toggleRequired = (key: (typeof PROFILE_FIELDS)[number]["key"], on: boolean) =>
    setFmt({ ...fmt, required: on ? [...fmt.required, key] : fmt.required.filter((k) => k !== key) })

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Resume sections</CardTitle>
          <CardDescription>Order and visibility of sections in the generated resume.</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="grid gap-2">
            {fmt.sections.map((s, i) => (
              <li key={s.key} className="flex items-center gap-3 rounded-lg border px-3 py-2" data-testid="format-section">
                <span className="w-5 text-sm text-muted-foreground tabular-nums">{i + 1}.</span>
                <span className={`flex-1 text-sm font-medium ${s.enabled ? "" : "text-muted-foreground line-through"}`}>{LABEL[s.key]}</span>
                <Button size="icon-sm" variant="ghost" aria-label={`Move ${LABEL[s.key]} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                <Button size="icon-sm" variant="ghost" aria-label={`Move ${LABEL[s.key]} down`} disabled={i === fmt.sections.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                <Switch
                  checked={s.enabled}
                  aria-label={`Show ${LABEL[s.key]}`}
                  onCheckedChange={(enabled) => setFmt({ ...fmt, sections: fmt.sections.map((x) => (x.key === s.key ? { ...x, enabled } : x)) })}
                />
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Required before applying</CardTitle>
          <CardDescription>Candidates must complete these to apply for jobs or accept invitations.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          {GROUPS.map((g) => (
            <fieldset key={g}>
              <legend className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{g}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {PROFILE_FIELDS.filter((f) => f.section === g).map((f) => (
                  <label key={f.key} className="flex items-center gap-2 text-sm">
                    <Checkbox checked={fmt.required.includes(f.key)} onCheckedChange={(v) => toggleRequired(f.key, v === true)} aria-label={`Require ${f.label}`} />
                    {f.label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </CardContent>
      </Card>
      <div className="lg:col-span-2">
        <Button disabled={pending} onClick={() => start(async () => void applyResult(await saveResumeFormatAction(fmt)))}>
          {pending && <Loader2 className="animate-spin" />} Save format
        </Button>
      </div>
    </div>
  )
}

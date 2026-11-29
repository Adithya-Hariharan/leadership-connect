"use client"

import { useState, useTransition } from "react"
import { EyeOff, Loader2, Radar, Search } from "lucide-react"
import { Field } from "@/components/field"
import { TagInput } from "@/components/tag-input"
import { Button } from "@/components/ui/button"
import { applyResult } from "@/lib/form"
import { cn } from "@/lib/utils"
import { updatePrivacyAction } from "../actions"
import { SectionCard } from "./section-card"

type Visibility = "ACTIVE" | "OPEN" | "HIDDEN"
const OPTIONS: { value: Visibility; icon: typeof Search; title: string; body: string }[] = [
  { value: "ACTIVE", icon: Search, title: "Actively looking", body: "Employers can find you and see that you’re actively looking." },
  { value: "OPEN", icon: Radar, title: "Open to offers", body: "Employers can find you; you’re not actively searching." },
  { value: "HIDDEN", icon: EyeOff, title: "Hidden", body: "No employer can find you. You can still apply to jobs." },
]

export function PrivacyForm({ initial }: { initial: { visibility: Visibility; blockedCompanies: string[] } }) {
  const [v, setV] = useState(initial)
  const [pending, start] = useTransition()
  return (
    <SectionCard id="privacy" title="Privacy" description="Control who can discover your anonymous profile.">
      <form
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault()
          start(async () => void applyResult(await updatePrivacyAction(v)))
        }}
      >
        <div role="radiogroup" aria-label="Profile visibility" className="grid gap-2 sm:grid-cols-3">
          {OPTIONS.map(({ value, icon: Icon, title, body }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={v.visibility === value}
              onClick={() => setV({ ...v, visibility: value })}
              className={cn(
                "rounded-xl border p-3 text-left transition",
                v.visibility === value ? "border-primary bg-primary/5 ring-2 ring-primary/20" : "hover:border-primary/40",
              )}
            >
              <Icon className="mb-2 size-4 text-primary" />
              <span className="block text-sm font-semibold">{title}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{body}</span>
            </button>
          ))}
        </div>
        <Field
          label="Block companies"
          htmlFor="blockedCompanies"
          hint="These employers will never see your profile in search, e.g. your current employer. Matching ignores case and “Pvt Ltd”-style suffixes."
        >
          <TagInput id="blockedCompanies" value={v.blockedCompanies} onChange={(blockedCompanies) => setV({ ...v, blockedCompanies })} placeholder="Company name, then Enter" max={50} />
        </Field>
        <Button type="submit" disabled={pending} className="justify-self-start">
          {pending && <Loader2 className="animate-spin" />} Save privacy settings
        </Button>
      </form>
    </SectionCard>
  )
}

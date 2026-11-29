import { EyeOff, GraduationCap, Languages, MapPin } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { AnonymousSummary } from "@/server/candidate-access"

/** What an employer sees before the candidate shares their profile. */
export function AnonymousProfile({ s }: { s: AnonymousSummary }) {
  const metrics = [
    ["Experience", s.totalExperience],
    ["Direct reports", s.teamDirect?.toLocaleString("en-IN") ?? "—"],
    ["Total team", s.teamIndirect?.toLocaleString("en-IN") ?? "—"],
    ["Revenue handled", s.revenue ?? "—"],
    ["Expected CTC", s.expectedCtc ?? "—"],
    ["Notice period", s.noticePeriodDays != null ? `${s.noticePeriodDays} days` : "—"],
  ]
  return (
    <Card data-testid="anonymous-profile">
      <CardHeader>
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary"><EyeOff className="size-5" /></span>
          <div>
            <CardTitle className="font-heading text-xl">{s.headline}</CardTitle>
            <p className="text-sm text-muted-foreground">
              Candidate {s.handle} · {[s.industry, s.function, s.department].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="grid gap-5">
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {metrics.map(([label, value]) => (
            <div key={label} className="rounded-lg bg-muted px-3 py-2">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-heading font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        {s.spanOfControl && <p className="text-sm"><span className="text-muted-foreground">Span of control:</span> {s.spanOfControl}</p>}
        {s.summary && <p className="text-sm leading-relaxed whitespace-pre-line">{s.summary}</p>}
        {s.roles.length > 0 && (
          <div>
            <h3 className="mb-2 text-xs font-semibold tracking-widest text-muted-foreground uppercase">Career</h3>
            <ol className="grid gap-2">
              {s.roles.map((r, i) => (
                <li key={i} className="flex flex-wrap justify-between gap-x-4 text-sm">
                  <span><span className="font-medium">{r.designation}</span> · {r.company}</span>
                  <span className="text-muted-foreground">{r.isCurrent ? "Current · " : ""}{r.duration}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
        <div className="grid gap-1.5 text-sm text-muted-foreground">
          {s.education.length > 0 && (
            <p className="flex gap-2"><GraduationCap className="mt-0.5 size-4 shrink-0" />{s.education.map((e) => `${e.qualification}${e.specialization ? `, ${e.specialization}` : ""} (${e.university})`).join("; ")}</p>
          )}
          {(s.currentLocation || s.preferredLocations.length > 0) && (
            <p className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0" />{s.currentLocation ?? "—"}{s.preferredLocations.length > 0 && ` · open to ${s.preferredLocations.join(", ")}`}</p>
          )}
          {s.languages.length > 0 && <p className="flex gap-2"><Languages className="mt-0.5 size-4 shrink-0" />{s.languages.join(", ")}</p>}
        </div>
      </CardContent>
    </Card>
  )
}

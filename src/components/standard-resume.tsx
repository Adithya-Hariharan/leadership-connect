import { differenceInMonths, format } from "date-fns"
import { Mail, MapPin, Phone } from "lucide-react"
import { COMPANY_SIZE_LABELS, REVENUE_BAND_LABELS, formatExperience } from "@/lib/labels"
import type { ResumeFormat } from "@/lib/profile-fields"
import type { FullProfile } from "@/server/profile"

/** The platform's standard leadership resume, laid out in the admin-defined section order. */
export function StandardResume({ profile: p, format: fmt, email }: { profile: FullProfile; format: ResumeFormat; email?: string }) {
  const sections = fmt.sections.filter((s) => s.enabled).map((s) => s.key)
  const current = p.experiences.find((e) => e.isCurrent)

  const blocks: Record<string, React.ReactNode> = {
    summary: (p.headline || p.summary) && (
      <Section title="Executive summary">
        {p.headline && <p className="font-medium">{p.headline}</p>}
        {p.summary && <p className="mt-1 whitespace-pre-line text-muted-foreground">{p.summary}</p>}
      </Section>
    ),
    leadership: (
      <Section title="Leadership snapshot">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Metric label="Experience" value={formatExperience(p.totalExperienceMonths)} />
          <Metric label="Direct reports" value={p.teamDirect?.toLocaleString("en-IN") ?? "—"} />
          <Metric label="Total team" value={p.teamIndirect?.toLocaleString("en-IN") ?? "—"} />
          <Metric label="Revenue handled" value={p.revenueBand ? REVENUE_BAND_LABELS[p.revenueBand] : "—"} />
        </dl>
        {p.spanOfControl && <p className="mt-3 text-sm"><span className="text-muted-foreground">Span of control:</span> {p.spanOfControl}</p>}
        <p className="mt-1 text-sm text-muted-foreground">
          {[p.industry?.name, p.function?.name, p.department?.name].filter(Boolean).join(" · ")}
        </p>
      </Section>
    ),
    experience: p.experiences.length > 0 && (
      <Section title="Experience">
        <ol className="grid gap-4">
          {p.experiences.map((e) => (
            <li key={e.id}>
              <div className="flex flex-wrap justify-between gap-x-4">
                <p className="font-semibold">{e.designation}, {e.company}</p>
                <p className="text-sm text-muted-foreground tabular-nums">
                  {format(e.startDate, "MMM yyyy")} – {e.isCurrent || !e.endDate ? "Present" : format(e.endDate, "MMM yyyy")}
                  {" · "}{formatExperience(differenceInMonths(e.endDate ?? new Date(), e.startDate))}
                </p>
              </div>
              <p className="text-sm text-muted-foreground">
                {[e.companyIndustry?.name, e.companySize && COMPANY_SIZE_LABELS[e.companySize]].filter(Boolean).join(" · ")}
              </p>
            </li>
          ))}
        </ol>
      </Section>
    ),
    education: p.educations.length > 0 && (
      <Section title="Education">
        <ul className="grid gap-2">
          {p.educations.map((e) => (
            <li key={e.id} className="flex flex-wrap justify-between gap-x-4">
              <span className="font-medium">{e.qualification}{e.specialization && `, ${e.specialization}`} · {e.university}</span>
              <span className="text-sm text-muted-foreground">{e.passingYear}</span>
            </li>
          ))}
        </ul>
      </Section>
    ),
    languages: p.languages.length > 0 && (
      <Section title="Languages"><p>{p.languages.join(", ")}</p></Section>
    ),
    locations: (p.currentLocation || p.preferredLocations.length > 0) && (
      <Section title="Locations">
        <p><span className="text-muted-foreground">Current:</span> {p.currentLocation ?? "—"}</p>
        {p.preferredLocations.length > 0 && <p><span className="text-muted-foreground">Preferred:</span> {p.preferredLocations.join(", ")}</p>}
      </Section>
    ),
  }

  return (
    <article className="mx-auto max-w-3xl rounded-xl border bg-card p-6 text-card-foreground shadow-sm sm:p-10 print:border-0 print:shadow-none" data-testid="standard-resume">
      <header className="border-b pb-5">
        <h2 className="text-3xl font-semibold">{p.fullName}</h2>
        {current && <p className="mt-1 text-lg text-muted-foreground">{current.designation}</p>}
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          {email && <span className="inline-flex items-center gap-1.5"><Mail className="size-3.5" />{email}</span>}
          {p.phone && <span className="inline-flex items-center gap-1.5"><Phone className="size-3.5" />{p.phone}</span>}
          {p.currentLocation && <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" />{p.currentLocation}</span>}
        </p>
      </header>
      <div className="grid gap-6 pt-6">
        {sections.map((key) => blocks[key] ? <div key={key}>{blocks[key]}</div> : null)}
      </div>
    </article>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-xs font-semibold tracking-widest text-gold-foreground uppercase dark:text-gold">{title}</h3>
      {children}
    </section>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-heading text-lg font-semibold">{value}</dd>
    </div>
  )
}

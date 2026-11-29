"use client"

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

// Single-series charts: one validated hue (--chart-1), no legend box (the title names the series),
// recessive grid/axes, thin bars with 4px rounded data-ends, tooltip on hover, and a text equivalent.

export function WeeklyBars({ data, label, testId }: { data: { label: string; value: number }[]; label: string; testId?: string }) {
  const total = data.reduce((t, d) => t + d.value, 0)
  if (total === 0)
    return (
      <div data-testid={testId} className="grid h-48 place-items-center rounded-lg border border-dashed text-sm text-muted-foreground">
        No {label.toLowerCase()} in the last {data.length} weeks yet
      </div>
    )
  return (
    <figure data-testid={testId}>
      <div className="h-48 w-full" aria-hidden>
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 8, right: 4, left: -24, bottom: 0 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="0" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
            <Tooltip
              cursor={{ fill: "var(--muted)" }}
              contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--popover-foreground)" }}
              labelStyle={{ color: "var(--muted-foreground)" }}
              formatter={(v) => [v as number, label]}
              labelFormatter={(l) => `Week of ${l}`}
            />
            <Bar dataKey="value" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="sr-only">
        {label} per week, last {data.length} weeks: {data.map((d) => `${d.label}: ${d.value}`).join(", ")}. Total {total}.
      </figcaption>
    </figure>
  )
}

/** Horizontal funnel in plain HTML: each step shows its count and conversion from the step before. */
export function Funnel({ steps, testId }: { steps: { label: string; value: number }[]; testId?: string }) {
  const max = Math.max(1, ...steps.map((s) => s.value))
  return (
    <ol className="grid gap-3" data-testid={testId}>
      {steps.map((s, i) => {
        const prev = steps[i - 1]?.value
        const rate = i > 0 && prev ? Math.round((s.value / prev) * 100) : null
        return (
          <li key={s.label} className="grid gap-1" title={`${s.label}: ${s.value}${rate !== null ? ` (${rate}% of previous step)` : ""}`}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span>{s.label}</span>
              <span className="tabular-nums">
                <span className="font-semibold">{s.value.toLocaleString("en-IN")}</span>
                {rate !== null && <span className="ml-2 text-xs text-muted-foreground">{rate}%</span>}
              </span>
            </div>
            <div className="h-2 rounded-full bg-muted">
              <div className="h-2 rounded-full bg-chart-1 transition-[width]" style={{ width: `${Math.max(s.value ? 2 : 0, (s.value / max) * 100)}%` }} />
            </div>
          </li>
        )
      })}
    </ol>
  )
}

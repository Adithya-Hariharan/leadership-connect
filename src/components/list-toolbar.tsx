"use client"

import { useEffect, useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Loader2, Search } from "lucide-react"
import { type Option, SimpleSelect } from "@/components/simple-select"
import { Input } from "@/components/ui/input"

type Filter = { param: string; label: string; options: Option[] }
type TextFilter = { param: string; label: string; type?: "text" | "number"; width?: string }

/** Search box + filters that live in the URL, so lists are shareable and server-rendered. */
export function ListToolbar({
  placeholder = "Search…",
  filters = [],
  textFilters = [],
}: {
  placeholder?: string
  filters?: Filter[]
  textFilters?: TextFilter[]
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [pending, start] = useTransition()
  const [q, setQ] = useState(params.get("q") ?? "")

  function update(changes: Record<string, string>) {
    const next = new URLSearchParams(params.toString())
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    next.delete("page")
    start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }))
  }

  useEffect(() => {
    if (q === (params.get("q") ?? "")) return
    const t = setTimeout(() => update({ q }), 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounce only on typing
  }, [q])

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <div className="relative min-w-56 flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="pl-8" aria-label="Search" />
      </div>
      {filters.map((f) => (
        <SimpleSelect
          key={f.param}
          aria-label={f.label}
          className="w-auto min-w-40"
          value={params.get(f.param) ?? ""}
          onChange={(v) => update({ [f.param]: v })}
          options={f.options}
          allowClear={f.label}
        />
      ))}
      {textFilters.map((f) => (
        <Input
          key={f.param}
          type={f.type ?? "text"}
          aria-label={f.label}
          placeholder={f.label}
          defaultValue={params.get(f.param) ?? ""}
          className={f.width ?? "w-40"}
          // Applied on blur/Enter rather than every keystroke
          onBlur={(e) => e.target.value !== (params.get(f.param) ?? "") && update({ [f.param]: e.target.value.trim() })}
          onKeyDown={(e) => e.key === "Enter" && update({ [f.param]: e.currentTarget.value.trim() })}
        />
      ))}
      {pending && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Loading" />}
    </div>
  )
}

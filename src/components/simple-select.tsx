"use client"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"

export type Option = { value: string; label: string }

/** Single-select with labels shown in the trigger. Empty string means "nothing selected". */
export function SimpleSelect({
  id,
  value,
  onChange,
  options,
  placeholder = "Select…",
  className,
  invalid,
  allowClear,
  "aria-label": ariaLabel,
}: {
  id?: string
  value: string | null | undefined
  onChange: (value: string) => void
  options: Option[]
  placeholder?: string
  className?: string
  invalid?: boolean
  allowClear?: string // label for the "clear" option, e.g. "All roles"
  "aria-label"?: string
}) {
  const all = allowClear ? [{ value: "", label: allowClear }, ...options] : options
  const items = Object.fromEntries(all.map((o) => [o.value, o.label]))
  return (
    <Select value={value ?? ""} onValueChange={(v) => onChange((v as string) ?? "")} items={items}>
      <SelectTrigger id={id} aria-label={ariaLabel} aria-invalid={invalid} className={cn("w-full min-w-0", className)}>
        <SelectValue placeholder={allowClear ?? placeholder} className="min-w-0 truncate" />
      </SelectTrigger>
      <SelectContent>
        {all.map((o) => (
          <SelectItem key={o.value || "__all"} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

import { cn } from "@/lib/utils"

const TONES = {
  neutral: "bg-muted text-muted-foreground",
  info: "bg-primary/10 text-primary",
  success: "bg-success/15 text-success",
  warning: "bg-warning/20 text-[color-mix(in_oklch,var(--warning),black_35%)] dark:text-warning",
  danger: "bg-destructive/12 text-destructive",
  gold: "bg-gold/20 text-gold-foreground dark:text-gold",
} as const
export type Tone = keyof typeof TONES

const STATUS_TONE: Record<string, Tone> = {
  ACTIVE: "success", APPROVED: "success", ACCEPTED: "success", SELECTED: "success",
  PENDING: "warning", SENT: "warning", DRAFT: "neutral", APPLIED: "info",
  SHORTLISTED: "gold", EXPIRED: "neutral", CLOSED: "neutral", WITHDRAWN: "neutral",
  REJECTED: "danger", DECLINED: "danger", SUSPENDED: "danger", DELETED: "danger", REVOKED: "danger",
  INACTIVE: "danger",
}

export function StatusBadge({ status, label, tone, className }: { status?: string; label: string; tone?: Tone; className?: string }) {
  const t = tone ?? STATUS_TONE[status ?? ""] ?? "neutral"
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", TONES[t], className)}>
      {label}
    </span>
  )
}

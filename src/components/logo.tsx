import Link from "next/link"
import { cn } from "@/lib/utils"

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2 font-heading text-lg font-semibold", className)}>
      <span className="grid size-8 place-items-center rounded-lg bg-gold text-sm font-bold text-gold-foreground">LC</span>
      Leadership Connect
    </Link>
  )
}

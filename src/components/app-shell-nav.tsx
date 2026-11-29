"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BarChart3,
  Briefcase,
  ClipboardList,
  FileText,
  Inbox,
  LayoutDashboard,
  ListTree,
  Mail,
  Search,
  Send,
  ShieldCheck,
  User,
  Users,
  type LucideIcon,
} from "lucide-react"
import type { NavItem } from "@/lib/nav"
import { cn } from "@/lib/utils"

const ICONS: Record<string, LucideIcon> = {
  layout: LayoutDashboard,
  users: Users,
  shield: ShieldCheck,
  masters: ListTree,
  jobs: Briefcase,
  questionnaire: ClipboardList,
  resume: FileText,
  user: User,
  search: Search,
  send: Send,
  inbox: Inbox,
  mail: Mail,
  chart: BarChart3,
}

export function AppShellNav({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname()
  // The most specific matching item is active ("/admin" should not stay lit on "/admin/users")
  const active = items
    .filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href
  return (
    <nav className="flex flex-col gap-0.5">
      {items.map((item) => {
        const Icon = ICONS[item.icon] ?? LayoutDashboard
        const isActive = item.href === active
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_3px_0_0_var(--sidebar-primary)]"
                : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" />
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}

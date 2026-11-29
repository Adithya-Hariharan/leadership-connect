"use client"

import { useState } from "react"
import { Menu } from "lucide-react"
import type { NavItem } from "@/lib/nav"
import { AppShellNav } from "@/components/app-shell-nav"
import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"

export function MobileNav({ items, home }: { items: NavItem[]; home: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" />}>
        <Menu />
      </SheetTrigger>
      <SheetContent side="left" className="w-72 border-sidebar-border bg-sidebar p-4 text-sidebar-foreground">
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <Logo href={home} className="mb-6 text-sidebar-foreground" />
        <AppShellNav items={items} onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  )
}

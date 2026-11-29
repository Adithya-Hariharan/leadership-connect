import type { Role } from "@prisma/client"
import { LogOut } from "lucide-react"
import { auth, signOut } from "@/auth"
import { homeFor } from "@/auth.config"
import { NAV, ROLE_LABEL } from "@/lib/nav"
import { AppShellNav } from "@/components/app-shell-nav"
import { Logo } from "@/components/logo"
import { MobileNav } from "@/components/mobile-nav"
import { ThemeToggle } from "@/components/theme-toggle"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"

export async function AppShell({ role, children }: { role: Role; children: React.ReactNode }) {
  const session = await auth()
  const username = session?.user?.username ?? ""
  const items = NAV[role]
  const home = homeFor(role)

  async function logout() {
    "use server"
    await signOut({ redirectTo: "/login" })
  }

  return (
    <div className="flex min-h-dvh">
      {/* Outer column stretches with the page so the navy background never stops short; inner nav stays sticky */}
      <div className="hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:block print:!hidden">
        <aside className="sticky top-0 flex h-dvh flex-col p-4">
          <Logo href={home} className="mb-8 px-1 text-sidebar-foreground" />
          <p className="mb-2 px-3 text-[11px] font-semibold tracking-widest text-sidebar-foreground/50 uppercase">
            {ROLE_LABEL[role]}
          </p>
          <AppShellNav items={items} />
        </aside>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 print:hidden items-center gap-2 border-b bg-background/85 px-4 backdrop-blur md:px-6">
          <MobileNav items={items} home={home} />
          <div className="flex-1" />
          <ThemeToggle />
          <div className="flex items-center gap-2 pl-2">
            <Avatar className="size-8">
              <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                {username.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <span className="hidden text-sm font-medium sm:inline" data-testid="current-user">
              {username}
            </span>
          </div>
          <form action={logout}>
            <Button variant="ghost" size="sm" type="submit" aria-label="Sign out">
              <LogOut />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </form>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  )
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold md:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

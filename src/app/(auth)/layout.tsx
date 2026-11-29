import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="relative hidden overflow-hidden bg-sidebar p-10 text-sidebar-foreground lg:flex lg:flex-col">
        <Logo className="text-sidebar-foreground" />
        <div className="mt-auto max-w-md">
          <p className="font-heading text-3xl leading-snug">
            “The right leader changes everything. Finding them shouldn’t compromise anyone’s privacy.”
          </p>
          <ul className="mt-8 space-y-3 text-sm text-sidebar-foreground/75">
            <li className="flex gap-3"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gold" />Employers see an anonymous summary first</li>
            <li className="flex gap-3"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gold" />Your CV unlocks only when you accept an invitation</li>
            <li className="flex gap-3"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gold" />Every employer is verified before they can search</li>
          </ul>
        </div>
        <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-gold/15 blur-3xl" />
      </aside>
      <main className="flex flex-col px-4 py-6 sm:px-8">
        <div className="flex items-center justify-between lg:justify-end">
          <Logo className="lg:hidden" />
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</div>
      </main>
    </div>
  )
}

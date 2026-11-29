import Link from "next/link"
import { EyeOff, KeyRound, ShieldCheck, Sparkles } from "lucide-react"
import { auth } from "@/auth"
import { homeFor } from "@/auth.config"
import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const STEPS = [
  { icon: EyeOff, title: "Anonymous first", body: "Employers see your experience, scale and impact, never your name, current employer or contact details." },
  { icon: KeyRound, title: "You hold the key", body: "Your full CV unlocks only for employers whose invitation you accept, and you can revoke access any time." },
  { icon: ShieldCheck, title: "Verified employers", body: "Every hiring company is checked against its GSTIN or CIN before it can search." },
  { icon: Sparkles, title: "Built for leaders", body: "Profiles capture team size, revenue handled and span of control, not just job titles." },
]

export default async function Landing() {
  const session = await auth()
  const home = session?.user ? homeFor(session.user.role) : null
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 md:px-8">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {home ? (
            <Link href={home} className={buttonVariants()}>Go to dashboard</Link>
          ) : (
            <>
              <Link href="/login" className={buttonVariants({ variant: "ghost" })}>Sign in</Link>
              <Link href="/signup" className={cn(buttonVariants(), "hidden sm:inline-flex")}>Get started</Link>
            </>
          )}
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 -top-40 mx-auto h-96 max-w-3xl rounded-full bg-gold/20 blur-3xl" />
        <div className="relative mx-auto max-w-4xl px-4 pt-16 pb-20 text-center md:pt-24">
          <p className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-gold" /> Confidential leadership hiring
          </p>
          <h1 className="text-4xl leading-tight font-semibold md:text-6xl">
            Where senior leaders and serious employers{" "}
            <span className="italic text-primary">meet on trust</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground md:text-lg">
            Leadership Connect keeps your identity private until you choose to share it, so you can explore your next
            role without your current employer ever knowing.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href="/signup/candidate" className={buttonVariants({ size: "lg", className: "h-11 px-6" })}>
              I’m a candidate
            </Link>
            <Link href="/signup/employer" className={buttonVariants({ size: "lg", variant: "outline", className: "h-11 px-6" })}>
              I’m hiring
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-24 sm:grid-cols-2 md:px-8 lg:grid-cols-4">
        {STEPS.map(({ icon: Icon, title, body }) => (
          <div key={title} className="rounded-xl border bg-card p-6">
            <span className="grid size-10 place-items-center rounded-lg bg-secondary text-primary">
              <Icon className="size-5" />
            </span>
            <h2 className="mt-4 text-lg font-semibold">{title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
          </div>
        ))}
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground md:px-8">
          <span>© {new Date().getFullYear()} Leadership Connect</span>
          <span className="flex gap-4">
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
          </span>
        </div>
      </footer>
    </div>
  )
}

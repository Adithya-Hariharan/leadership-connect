import type { Metadata } from "next"
import Link from "next/link"
import { Building2, UserRound } from "lucide-react"

export const metadata: Metadata = { title: "Create account" }

const OPTIONS = [
  {
    href: "/signup/candidate",
    icon: UserRound,
    title: "I’m a candidate",
    body: "Build a confidential leadership profile. Choose who sees your CV.",
  },
  {
    href: "/signup/employer",
    icon: Building2,
    title: "I’m hiring",
    body: "Post leadership roles and invite verified senior talent.",
  },
]

export default function SignupChooser() {
  return (
    <>
      <h1 className="text-3xl font-semibold">Create your account</h1>
      <p className="mt-2 text-sm text-muted-foreground">How will you use Leadership Connect?</p>
      <div className="mt-8 grid gap-3">
        {OPTIONS.map(({ href, icon: Icon, title, body }) => (
          <Link
            key={href}
            href={href}
            className="group flex items-start gap-4 rounded-xl border bg-card p-5 transition hover:border-primary/40 hover:shadow-md"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-secondary text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
              <Icon className="size-5" />
            </span>
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="mt-0.5 block text-sm text-muted-foreground">{body}</span>
            </span>
          </Link>
        ))}
      </div>
      <p className="mt-8 text-center text-sm text-muted-foreground">
        Already registered?{" "}
        <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </>
  )
}

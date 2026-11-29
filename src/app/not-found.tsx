import Link from "next/link"
import { Compass } from "lucide-react"
import { Logo } from "@/components/logo"
import { buttonVariants } from "@/components/ui/button"

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
      <Logo />
      <span className="grid size-14 place-items-center rounded-2xl bg-secondary text-primary"><Compass className="size-7" /></span>
      <div>
        <h1 className="text-3xl font-semibold">Page not found</h1>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          This page doesn’t exist, or it’s no longer available. Jobs disappear once they close or expire.
        </p>
      </div>
      <Link href="/" className={buttonVariants()}>Back to safety</Link>
    </div>
  )
}

import { requireUser } from "@/auth"
import { AppShell } from "@/components/app-shell"

export default async function EmployerLayout({ children }: { children: React.ReactNode }) {
  await requireUser("EMPLOYER")
  return <AppShell role="EMPLOYER">{children}</AppShell>
}

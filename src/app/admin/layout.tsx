import { requireUser } from "@/auth"
import { AppShell } from "@/components/app-shell"

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireUser("ADMIN")
  return <AppShell role="ADMIN">{children}</AppShell>
}

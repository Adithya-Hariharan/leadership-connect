import { requireUser } from "@/auth"
import { AppShell } from "@/components/app-shell"

export default async function CandidateLayout({ children }: { children: React.ReactNode }) {
  await requireUser("CANDIDATE")
  return <AppShell role="CANDIDATE">{children}</AppShell>
}

import type { Metadata } from "next"
import Link from "next/link"
import { PageHeader } from "@/components/app-shell"
import { cn } from "@/lib/utils"
import { MASTER_KINDS, MASTER_LABELS, type MasterKind, listMasters } from "@/server/masters"
import { MasterList } from "./master-list"

export const metadata: Metadata = { title: "Master data" }

export default async function MastersPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { kind: raw } = await searchParams
  const kind: MasterKind = MASTER_KINDS.includes(raw as MasterKind) ? (raw as MasterKind) : "industry"
  const rows = await listMasters(kind)
  return (
    <>
      <PageHeader
        title="Master data"
        description="The options candidates and employers choose from. Values in use can be hidden but not deleted."
      />
      <nav className="mb-5 inline-flex rounded-lg bg-muted p-1" aria-label="Master type">
        {MASTER_KINDS.map((k) => (
          <Link
            key={k}
            href={`/admin/masters?kind=${k}`}
            aria-current={k === kind ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition",
              k === kind && "bg-background text-foreground shadow-sm",
            )}
          >
            {MASTER_LABELS[k].plural}
          </Link>
        ))}
      </nav>
      <MasterList kind={kind} rows={rows} label={MASTER_LABELS[kind].singular} />
    </>
  )
}

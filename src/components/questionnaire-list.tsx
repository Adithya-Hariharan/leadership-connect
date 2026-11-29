"use client"

import Link from "next/link"
import { ClipboardList, Pencil, Plus, Trash2 } from "lucide-react"
import { ConfirmButton } from "@/components/confirm-button"
import { EmptyState } from "@/components/stat-card"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { ActionResult } from "@/lib/validation"

type Row = { id: string; title: string; _count: { questions: number; jobs: number } }

export function QuestionnaireList({ rows, basePath, onDelete }: { rows: Row[]; basePath: string; onDelete: (id: string) => Promise<ActionResult> }) {
  if (rows.length === 0)
    return (
      <EmptyState
        title="No questionnaires yet"
        body="Screening questions help you filter applicants, e.g. “Have you led a P&L above ₹500 Cr?”"
        action={<Link href={`${basePath}/new`} className={buttonVariants()}><Plus /> New questionnaire</Link>}
      />
    )
  return (
    <div className="grid gap-3">
      {rows.map((q) => (
        <Card key={q.id} className="flex-row items-center gap-3 px-5 py-4" data-testid="questionnaire-row">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-primary"><ClipboardList className="size-4" /></span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{q.title}</p>
            <p className="text-sm text-muted-foreground">
              {q._count.questions} question{q._count.questions === 1 ? "" : "s"} · used by {q._count.jobs} job{q._count.jobs === 1 ? "" : "s"}
            </p>
          </div>
          <Link href={`${basePath}/${q.id}`} className={buttonVariants({ variant: "ghost", size: "icon-sm" })} aria-label={`Edit ${q.title}`}><Pencil /></Link>
          <ConfirmButton size="icon-sm" variant="ghost" destructive title={`Delete “${q.title}”?`} description="Jobs using it will no longer ask these questions." confirmLabel="Delete" action={() => onDelete(q.id)}>
            <Trash2 aria-label={`Delete ${q.title}`} />
          </ConfirmButton>
        </Card>
      ))}
    </div>
  )
}

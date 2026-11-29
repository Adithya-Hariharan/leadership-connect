"use client"

import { useState, useTransition } from "react"
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2, X } from "lucide-react"
import { ConfirmButton } from "@/components/confirm-button"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { applyResult } from "@/lib/form"
import {
  createMasterAction,
  deleteMasterAction,
  moveMasterAction,
  renameMasterAction,
  setMasterActiveAction,
} from "../actions"

type Row = { id: string; name: string; isActive: boolean }

export function MasterList({ kind, rows, label }: { kind: string; rows: Row[]; label: string }) {
  const [pending, start] = useTransition()
  const [name, setName] = useState("")
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)

  const run = (fn: () => Promise<Parameters<typeof applyResult>[0]>, after?: () => void) =>
    start(async () => {
      if (applyResult(await fn())) after?.()
    })

  return (
    <Card className="gap-0 py-0">
      <form
        className="flex gap-2 border-b p-4"
        onSubmit={(e) => {
          e.preventDefault()
          run(() => createMasterAction(kind, name), () => setName(""))
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={`New ${label.toLowerCase()} name`} aria-label={`New ${label.toLowerCase()}`} />
        <Button type="submit" disabled={pending || !name.trim()}>
          <Plus /> Add
        </Button>
      </form>
      <ul className="divide-y">
        {rows.map((row, i) => (
          <li key={row.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5" data-testid="master-row">
            {editing?.id === row.id ? (
              <form
                className="flex flex-1 gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  run(() => renameMasterAction(kind, row.id, editing.name), () => setEditing(null))
                }}
              >
                <Input autoFocus value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} aria-label="Name" />
                <Button type="submit" size="icon" aria-label="Save"><Check /></Button>
                <Button type="button" size="icon" variant="ghost" aria-label="Cancel" onClick={() => setEditing(null)}><X /></Button>
              </form>
            ) : (
              <span className={`flex-1 text-sm font-medium ${row.isActive ? "" : "text-muted-foreground line-through"}`}>
                {row.name}
                {!row.isActive && <Badge variant="secondary" className="ml-2 no-underline">Hidden</Badge>}
              </span>
            )}
            <div className="flex items-center gap-1">
              <Button size="icon-sm" variant="ghost" aria-label={`Move ${row.name} up`} disabled={i === 0 || pending} onClick={() => run(() => moveMasterAction(kind, row.id, "up"))}>
                <ArrowUp />
              </Button>
              <Button size="icon-sm" variant="ghost" aria-label={`Move ${row.name} down`} disabled={i === rows.length - 1 || pending} onClick={() => run(() => moveMasterAction(kind, row.id, "down"))}>
                <ArrowDown />
              </Button>
              <Button size="icon-sm" variant="ghost" aria-label={`Rename ${row.name}`} onClick={() => setEditing({ id: row.id, name: row.name })}>
                <Pencil />
              </Button>
              <Switch
                checked={row.isActive}
                aria-label={`${row.name} active`}
                onCheckedChange={(v) => run(() => setMasterActiveAction(kind, row.id, v))}
                className="mx-2"
              />
              <ConfirmButton
                size="icon-sm"
                variant="ghost"
                title={`Delete “${row.name}”?`}
                description="Only values that nobody has used can be deleted."
                confirmLabel="Delete"
                destructive
                action={() => deleteMasterAction(kind, row.id)}
              >
                <Trash2 aria-label={`Delete ${row.name}`} />
              </ConfirmButton>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

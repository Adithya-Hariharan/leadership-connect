"use client"

import { useRef, useState, useTransition } from "react"
import { format } from "date-fns"
import { FileText, Loader2, Trash2, Upload } from "lucide-react"
import { ConfirmButton } from "@/components/confirm-button"
import { applyResult } from "@/lib/form"
import { cn } from "@/lib/utils"
import { removeResumeAction, uploadResumeAction } from "../actions"
import { SectionCard } from "./section-card"

const MAX = 5 * 1024 * 1024

export function ResumeCard({ fileName, uploadedAt }: { fileName: string | null; uploadedAt: string | null }) {
  const input = useRef<HTMLInputElement>(null)
  const [pending, start] = useTransition()
  const [drag, setDrag] = useState(false)

  const upload = (file: File | undefined) => {
    if (!file) return
    if (file.size > MAX) return applyResult({ ok: false, error: "Resume must be 5 MB or smaller" })
    const form = new FormData()
    form.set("resume", file)
    start(async () => {
      applyResult(await uploadResumeAction(form))
      if (input.current) input.current.value = ""
    })
  }

  return (
    <SectionCard id="resume" title="Resume" description="Stored privately. Employers can download it only after you accept their invitation, through a link that expires in minutes.">
      {fileName && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border p-3" data-testid="resume-current">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-primary"><FileText className="size-4" /></span>
            <div className="min-w-0">
              <p className="truncate font-medium">{fileName}</p>
              {uploadedAt && <p className="text-xs text-muted-foreground">Uploaded {format(new Date(uploadedAt), "d MMM yyyy")}</p>}
            </div>
          </div>
          <ConfirmButton size="icon-sm" variant="ghost" destructive title="Remove your resume?" confirmLabel="Remove" action={removeResumeAction}>
            <Trash2 aria-label="Remove resume" />
          </ConfirmButton>
        </div>
      )}
      <label
        onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files[0]) }}
        className={cn(
          "flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition",
          drag ? "border-primary bg-primary/5" : "hover:border-primary/50 hover:bg-muted/50",
        )}
      >
        {pending ? <Loader2 className="size-6 animate-spin text-primary" /> : <Upload className="size-6 text-muted-foreground" />}
        <span className="text-sm font-medium">{fileName ? "Replace resume" : "Upload your resume"}</span>
        <span className="text-xs text-muted-foreground">PDF or Word, up to 5 MB. Drag and drop or click to browse.</span>
        <input
          ref={input}
          type="file"
          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          aria-label="Resume file"
          disabled={pending}
          onChange={(e) => upload(e.target.files?.[0])}
        />
      </label>
    </SectionCard>
  )
}

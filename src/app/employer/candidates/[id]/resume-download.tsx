"use client"

import { useTransition } from "react"
import { Download, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { resumeDownloadAction } from "../../actions"

export function ResumeDownload({ candidateId, hasResume }: { candidateId: string; hasResume: boolean }) {
  const [pending, start] = useTransition()
  if (!hasResume) return <p className="text-sm text-muted-foreground">No resume uploaded yet.</p>
  return (
    <Button
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await resumeDownloadAction(candidateId)
          if ("error" in res) toast.error(res.error)
          // The signed link expires in minutes, so it's fetched on click rather than rendered into the page
          else window.location.assign(res.url)
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" /> : <Download />} Download resume
    </Button>
  )
}

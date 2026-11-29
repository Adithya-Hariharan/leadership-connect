import { CircleCheck } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"

const ANCHOR: Record<string, string> = {
  Personal: "#personal",
  Leadership: "#career",
  Compensation: "#career",
  Education: "#education",
  Experience: "#experience",
  Resume: "#resume",
}

export function CompletenessCard({ percent, missing }: { percent: number; missing: { key: string; label: string; section: string }[] }) {
  return (
    <Card data-testid="completeness">
      <CardHeader>
        <CardTitle>Profile strength</CardTitle>
        <CardDescription>
          {missing.length ? "Complete every required item to apply for jobs." : "You can apply for jobs and accept invitations."}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex items-baseline gap-2">
          <span className="font-heading text-4xl font-semibold tabular-nums" data-testid="completeness-percent">{percent}%</span>
          <span className="text-sm text-muted-foreground">complete</span>
        </div>
        <Progress value={percent} aria-label="Profile completeness" />
        {missing.length ? (
          <ul className="grid gap-1.5 text-sm">
            {missing.map((m) => (
              <li key={m.key}>
                <a href={ANCHOR[m.section] ?? "#"} className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
                  <span className="size-1.5 rounded-full bg-warning" /> {m.label}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-2 text-sm font-medium text-success"><CircleCheck className="size-4" /> All required details added</p>
        )}
      </CardContent>
    </Card>
  )
}

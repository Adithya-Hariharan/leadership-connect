import type { Metadata } from "next"
import Link from "next/link"
import { formatDistanceToNowStrict } from "date-fns"
import { Building2, EyeOff } from "lucide-react"
import { PageHeader } from "@/components/app-shell"
import { JobMeta } from "@/components/job-meta"
import { ListToolbar } from "@/components/list-toolbar"
import { Pagination } from "@/components/pagination"
import { EmptyState } from "@/components/stat-card"
import { Card } from "@/components/ui/card"
import { currentCandidate } from "@/server/current"
import { publicCompany, searchJobs } from "@/server/jobs"
import { masterOptions } from "@/server/masters"

export const metadata: Metadata = { title: "Jobs" }

type SP = { q?: string; industry?: string; function?: string; department?: string; location?: string; exp?: string; page?: string }

export default async function CandidateJobs({ searchParams }: { searchParams: Promise<SP> }) {
  const [, sp, options] = await Promise.all([currentCandidate(), searchParams, masterOptions()])
  const page = Number(sp.page) || 1
  const { rows, total, pages } = await searchJobs({ ...sp, page })
  return (
    <>
      <PageHeader title="Leadership roles" description="Live roles from verified employers. Confidential postings hide the company name until later in the process." />
      <ListToolbar
        placeholder="Search job titles and descriptions"
        filters={[
          { param: "industry", label: "All industries", options: options.industries },
          { param: "function", label: "All functions", options: options.functions },
          { param: "department", label: "All departments", options: options.departments },
        ]}
        textFilters={[
          { param: "location", label: "Location" },
          { param: "exp", label: "Your years of exp.", type: "number", width: "w-44" },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState title="No matching roles" body="Try removing a filter. New leadership roles are added every week." />
      ) : (
        <div className="grid gap-3">
          {rows.map((j) => {
            const company = publicCompany(j)
            return (
              <Card key={j.id} className="relative gap-2 px-5 py-4 transition hover:border-primary/40 hover:shadow-md" data-testid="job-card">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link href={`/candidate/jobs/${j.id}`} className="font-heading text-lg font-semibold after:absolute after:inset-0">{j.title}</Link>
                  <span className="text-xs text-muted-foreground">{j.publishedAt && `Posted ${formatDistanceToNowStrict(j.publishedAt)} ago`}</span>
                </div>
                <p className="flex items-center gap-1.5 text-sm font-medium">
                  {company.confidential ? <EyeOff className="size-4 text-gold" /> : <Building2 className="size-4 text-muted-foreground" />}
                  {company.name}
                </p>
                <JobMeta job={j} />
                <p className="text-xs text-muted-foreground">{[j.industry?.name, j.function?.name, j.department?.name].filter(Boolean).join(" · ")}</p>
              </Card>
            )
          })}
        </div>
      )}
      <Pagination page={page} pages={pages} total={total} searchParams={sp} basePath="/candidate/jobs" />
    </>
  )
}

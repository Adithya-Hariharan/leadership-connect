import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function Pagination({
  page,
  pages,
  total,
  searchParams,
  basePath,
}: {
  page: number
  pages: number
  total: number
  searchParams: Record<string, string | undefined>
  basePath: string
}) {
  const href = (p: number) => {
    const sp = new URLSearchParams(Object.entries(searchParams).filter(([, v]) => v) as [string, string][])
    sp.set("page", String(p))
    return `${basePath}?${sp.toString()}`
  }
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
      <span>
        {total} result{total === 1 ? "" : "s"}
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-2">
          <Link
            aria-disabled={page <= 1}
            href={href(page - 1)}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), page <= 1 && "pointer-events-none opacity-50")}
          >
            <ChevronLeft /> Prev
          </Link>
          <span>
            Page {page} of {pages}
          </span>
          <Link
            aria-disabled={page >= pages}
            href={href(page + 1)}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), page >= pages && "pointer-events-none opacity-50")}
          >
            Next <ChevronRight />
          </Link>
        </div>
      )}
    </div>
  )
}

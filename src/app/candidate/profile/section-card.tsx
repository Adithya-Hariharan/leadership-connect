import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function SectionCard({
  id,
  title,
  description,
  action,
  children,
}: {
  id: string
  title: string
  description?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Card id={id} className="scroll-mt-20" aria-labelledby={`${id}-title`}>
      <CardHeader>
        <CardTitle id={`${id}-title`} className="font-heading text-lg">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

/** Label suffix marking fields the admin's resume format requires. */
export const req = (required: Set<string>, key: string, label: string) =>
  required.has(key) ? (
    // One inline span so the asterisk wraps with the text instead of becoming a separate flex item
    <span>
      {label}&nbsp;<span className="text-destructive" aria-hidden>*</span>
    </span>
  ) : (
    label
  )

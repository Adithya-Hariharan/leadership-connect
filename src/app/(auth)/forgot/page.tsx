"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { ArrowLeft, Loader2, MailCheck } from "lucide-react"
import { Field } from "@/components/field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { forgotPasswordAction, forgotUserIdAction } from "../actions"

type Mode = "password" | "userid"

export default function ForgotPage() {
  const [pending, start] = useTransition()
  const [sent, setSent] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  function submit(mode: Mode, value: string) {
    setError(null)
    start(async () => {
      const result = mode === "password" ? await forgotPasswordAction({ identifier: value }) : await forgotUserIdAction({ email: value })
      if (result.ok) setSent(result.message ?? "Check your email")
      else setError(result.fieldErrors ? Object.values(result.fieldErrors)[0]?.[0] ?? result.error : result.error)
    })
  }

  return (
    <>
      <Link href="/login" className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to sign in
      </Link>
      <h1 className="text-3xl font-semibold">Account recovery</h1>
      {sent ? (
        <div className="mt-8 rounded-xl border bg-card p-6 text-center" role="status">
          <MailCheck className="mx-auto size-10 text-success" />
          <p className="mt-3 font-medium">{sent}</p>
          <p className="mt-1 text-sm text-muted-foreground">It may take a minute to arrive. Check your spam folder too.</p>
        </div>
      ) : (
        <Tabs defaultValue="password" className="mt-6" onValueChange={() => setError(null)}>
          <TabsList className="w-full">
            <TabsTrigger value="password">Forgot password</TabsTrigger>
            <TabsTrigger value="userid">Forgot user ID</TabsTrigger>
          </TabsList>
          <TabsContent value="password">
            <RecoveryForm
              id="identifier"
              label="User ID or email"
              help="We’ll email you a link to choose a new password."
              button="Send reset link"
              pending={pending}
              error={error}
              onSubmit={(v) => submit("password", v)}
            />
          </TabsContent>
          <TabsContent value="userid">
            <RecoveryForm
              id="email"
              type="email"
              label="Registered email"
              help="We’ll email your user ID to this address."
              button="Email my user ID"
              pending={pending}
              error={error}
              onSubmit={(v) => submit("userid", v)}
            />
          </TabsContent>
        </Tabs>
      )}
    </>
  )
}

function RecoveryForm(props: {
  id: string
  type?: string
  label: string
  help: string
  button: string
  pending: boolean
  error: string | null
  onSubmit: (value: string) => void
}) {
  const [value, setValue] = useState("")
  return (
    <form
      className="mt-4 grid gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        props.onSubmit(value)
      }}
    >
      <p className="text-sm text-muted-foreground">{props.help}</p>
      <Field label={props.label} htmlFor={props.id} error={props.error ?? undefined}>
        <Input id={props.id} type={props.type ?? "text"} value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={!!props.error} />
      </Field>
      <Button type="submit" size="lg" disabled={props.pending}>
        {props.pending && <Loader2 className="animate-spin" />}
        {props.button}
      </Button>
    </form>
  )
}

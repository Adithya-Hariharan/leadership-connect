"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { ArrowLeft, Loader2 } from "lucide-react"
import { Field } from "@/components/field"
import { SimpleSelect } from "@/components/simple-select"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { applyResult } from "@/lib/form"
import { createUserAction } from "../../actions"

type Role = "CANDIDATE" | "EMPLOYER" | "ADMIN"

const FIELDS: Record<Role, [name: string, label: string][]> = {
  CANDIDATE: [["fullName", "Full name"]],
  EMPLOYER: [["companyName", "Company name"], ["gstOrCin", "GSTIN or CIN"], ["contactName", "Contact person"], ["contactPhone", "Contact phone"]],
  ADMIN: [],
}

export default function NewUserPage() {
  const [role, setRole] = useState<Role>("CANDIDATE")
  const [values, setValues] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, start] = useTransition()

  const field = (name: string, label: string, type = "text") => (
    <Field key={name} label={label} htmlFor={name} error={errors[name]}>
      <Input id={name} type={type} value={values[name] ?? ""} onChange={(e) => setValues({ ...values, [name]: e.target.value })} aria-invalid={!!errors[name]} />
    </Field>
  )

  return (
    <>
      <Link href="/admin/users" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Users
      </Link>
      <h1 className="mb-6 text-2xl font-semibold md:text-3xl">New user</h1>
      <Card className="max-w-2xl">
        <CardContent>
          <form
            className="grid gap-4 sm:grid-cols-2"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              setErrors({})
              start(async () => {
                const result = await createUserAction({ ...values, role })
                if (result && !result.ok) {
                  applyResult(result)
                  setErrors(Object.fromEntries(Object.entries(result.fieldErrors ?? {}).map(([k, v]) => [k, v?.[0] ?? ""])))
                }
              })
            }}
          >
            <Field label="Role" htmlFor="role" className="sm:col-span-2">
              <SimpleSelect
                id="role"
                value={role}
                onChange={(v) => setRole(v as Role)}
                options={[{ value: "CANDIDATE", label: "Candidate" }, { value: "EMPLOYER", label: "Employer (approved)" }, { value: "ADMIN", label: "Administrator" }]}
              />
            </Field>
            {FIELDS[role].map(([n, l]) => field(n, l))}
            {field("username", "User ID")}
            {field("email", "Email", "email")}
            <div className="sm:col-span-2">{field("password", "Temporary password", "text")}</div>
            <p className="text-xs text-muted-foreground sm:col-span-2">
              The user receives an email with their user ID. Share the temporary password separately.
            </p>
            <Button type="submit" disabled={pending} className="sm:col-span-2 sm:justify-self-start">
              {pending && <Loader2 className="animate-spin" />}
              Create user
            </Button>
          </form>
        </CardContent>
      </Card>
    </>
  )
}

"use client"

import { useState, useTransition } from "react"
import { Loader2, Mail, Trash2 } from "lucide-react"
import { ConfirmButton } from "@/components/confirm-button"
import { Field } from "@/components/field"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { applyResult } from "@/lib/form"
import { deleteUserAction, sendResetLinkAction, setPasswordAction, updateUserAction } from "../../actions"

type U = { id: string; username: string; email: string; isActive: boolean }

export function UserActions({ user, isSelf }: { user: U; isSelf: boolean }) {
  const [form, setForm] = useState(user)
  const [password, setPassword] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, start] = useTransition()

  return (
    <div className="grid content-start gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Login details</CardTitle>
          <CardDescription>Changing the email or user ID changes how this person signs in.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault()
              setErrors({})
              start(async () => {
                const r = await updateUserAction(user.id, form)
                applyResult(r)
                if (!r.ok) setErrors(Object.fromEntries(Object.entries(r.fieldErrors ?? {}).map(([k, v]) => [k, v?.[0] ?? ""])))
              })
            }}
          >
            <Field label="User ID" htmlFor="username" error={errors.username}>
              <Input id="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
            </Field>
            <Field label="Email" htmlFor="email" error={errors.email}>
              <Input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <label className="flex items-center gap-3 text-sm sm:col-span-2">
              <Switch checked={form.isActive} disabled={isSelf} onCheckedChange={(v) => setForm({ ...form, isActive: v })} aria-label="Account active" />
              Account active {isSelf && <span className="text-muted-foreground">(you can’t deactivate yourself)</span>}
            </label>
            <Button type="submit" disabled={pending} className="sm:justify-self-start">
              {pending && <Loader2 className="animate-spin" />} Save changes
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
          <CardDescription>Email a reset link (recommended), or set a temporary password yourself.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <Button variant="outline" className="justify-self-start" disabled={pending} onClick={() => start(async () => void applyResult(await sendResetLinkAction(user.id)))}>
            <Mail /> Email reset link
          </Button>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              start(async () => {
                if (applyResult(await setPasswordAction(user.id, password))) setPassword("")
              })
            }}
          >
            <Field label="New temporary password" htmlFor="new-password" className="min-w-56 flex-1">
              <Input id="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            <Button type="submit" variant="secondary" disabled={pending || !password}>Set password</Button>
          </form>
        </CardContent>
      </Card>

      {!isSelf && (
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle>Delete account</CardTitle>
            <CardDescription>Permanently removes the account, profile, resume, applications and invitations.</CardDescription>
          </CardHeader>
          <CardContent>
            <ConfirmButton
              destructive
              variant="destructive"
              size="default"
              title={`Delete ${user.username}?`}
              description="This can’t be undone. Consider deactivating instead."
              confirmLabel="Delete permanently"
              action={() => deleteUserAction(user.id)}
            >
              <Trash2 /> Delete account
            </ConfirmButton>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

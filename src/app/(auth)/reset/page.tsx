import type { Metadata } from "next"
import Link from "next/link"
import { ResetForm } from "./reset-form"

export const metadata: Metadata = { title: "Choose a new password" }

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams
  return (
    <>
      <h1 className="text-3xl font-semibold">Choose a new password</h1>
      {token ? (
        <ResetForm token={token} />
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          This link is incomplete.{" "}
          <Link href="/forgot" className="font-medium text-primary underline">Request a new one</Link>.
        </p>
      )}
    </>
  )
}

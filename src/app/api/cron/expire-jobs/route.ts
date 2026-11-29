import { expireInvites } from "@/server/invites"
import { expireJobs } from "@/server/jobs"

// Vercel Cron calls this daily (see vercel.json) with "Authorization: Bearer $CRON_SECRET".
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }
  const [expired, invitesExpired] = await Promise.all([expireJobs(), expireInvites()])
  return Response.json({ ok: true, expired, invitesExpired })
}

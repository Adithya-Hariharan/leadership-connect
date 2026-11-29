import { readSignedLocal } from "@/server/storage"

// Serves locally stored resumes through HMAC-signed, expiring links (dev/self-hosted only;
// on Supabase the signed URL points straight at Supabase Storage).
export async function GET(request: Request) {
  const file = await readSignedLocal(new URL(request.url).searchParams).catch(() => null)
  if (!file) return new Response("Link expired or invalid", { status: 403 })
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `attachment; filename="${file.name.replace(/[^\w.\- ]/g, "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  })
}

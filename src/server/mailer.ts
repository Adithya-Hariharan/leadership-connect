import { Resend } from "resend"
import { db } from "@/lib/db"

export type Email = { to: string; subject: string; heading: string; body: string[]; cta?: { label: string; url: string } }

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

function render({ heading, body, cta }: Email) {
  const paragraphs = body.map((p) => `<p style="margin:0 0 14px;line-height:1.55">${escape(p)}</p>`).join("")
  const button = cta
    ? `<p style="margin:22px 0"><a href="${escape(cta.url)}" style="background:#1e293b;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">${escape(cta.label)}</a></p>`
    : ""
  const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a">
<p style="font-weight:700;letter-spacing:.02em;color:#475569;margin:0 0 18px">Leadership Connect</p>
<h1 style="font-size:20px;margin:0 0 16px">${escape(heading)}</h1>${paragraphs}${button}
<p style="font-size:12px;color:#64748b;margin-top:28px">You received this because you have an account on Leadership Connect.</p></div>`
  const text = [heading, "", ...body, ...(cta ? ["", `${cta.label}: ${cta.url}`] : [])].join("\n")
  return { html, text }
}

/** Records every email in EmailOutbox; delivers through Resend when RESEND_API_KEY is set. Never throws. */
export async function sendEmail(email: Email) {
  const { html, text } = render(email)
  const row = await db.emailOutbox.create({ data: { to: email.to, subject: email.subject, html, text } })
  const key = process.env.RESEND_API_KEY
  if (!key) return row
  try {
    const { error } = await new Resend(key).emails.send({
      from: process.env.EMAIL_FROM ?? "Leadership Connect <onboarding@resend.dev>",
      to: email.to,
      subject: email.subject,
      html,
      text,
    })
    await db.emailOutbox.update({
      where: { id: row.id },
      data: error ? { error: error.message } : { sentAt: new Date() },
    })
  } catch (e) {
    await db.emailOutbox.update({ where: { id: row.id }, data: { error: String(e) } })
  }
  return row
}

export const appUrl = (path: string) => `${process.env.APP_URL ?? "http://localhost:3000"}${path}`

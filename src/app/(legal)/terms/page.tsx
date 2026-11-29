import type { Metadata } from "next"

export const metadata: Metadata = { title: "Terms of Use" }

// Template text: have it reviewed by a lawyer before launch.
export default function Terms() {
  return (
    <>
      <h1>Terms of Use</h1>
      <p className="text-muted-foreground">Starting template. Have it reviewed by a qualified lawyer before launch.</p>
      <h2>Accounts</h2>
      <ul>
        <li>You must provide accurate information and keep your password confidential.</li>
        <li>Employers must be legitimate businesses and may only use candidate data for genuine hiring.</li>
      </ul>
      <h2>Acceptable use</h2>
      <ul>
        <li>No scraping, bulk exporting, reselling or sharing candidate data outside your hiring process.</li>
        <li>No spam. Invitations are rate-limited, and abuse leads to suspension.</li>
        <li>Job postings must describe real, open positions.</li>
      </ul>
      <h2>Platform rights</h2>
      <p>
        Administrators may verify, suspend or remove accounts and postings that breach these terms. Job postings expire
        after 30 days unless renewed.
      </p>
    </>
  )
}

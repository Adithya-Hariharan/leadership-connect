import type { Metadata } from "next"

export const metadata: Metadata = { title: "Privacy Policy" }

// Template text: have it reviewed by a lawyer before handling real candidate data.
export default function Privacy() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p className="text-muted-foreground">
        This is a starting template aligned with India’s Digital Personal Data Protection Act, 2023. Have it reviewed
        by a qualified lawyer before launch.
      </p>
      <h2>What we collect</h2>
      <ul>
        <li>Account details: user ID, email and a securely hashed password.</li>
        <li>Candidate profile: name, date of birth, education, work history, compensation, locations, languages, and leadership metrics you choose to provide; your uploaded resume.</li>
        <li>Employer details: company name, GSTIN/CIN, contact person and phone.</li>
        <li>Activity: job postings, applications, invitations, and a log of who viewed or downloaded a CV.</li>
      </ul>
      <h2>How candidate data is shared</h2>
      <ul>
        <li>Verified employers see only an anonymous summary. Company names, contact details and your resume are hidden.</li>
        <li>Your full profile and resume are shared only with an employer whose invitation you accept, or to whom you apply.</li>
        <li>You can hide your profile, block specific companies, and revoke an employer’s access at any time.</li>
        <li>Your age is never shown to employers.</li>
      </ul>
      <h2>Your rights</h2>
      <p>
        You may access, correct or delete your personal data, and withdraw consent at any time from your account
        settings or by contacting the administrator. Deleting your account permanently removes your profile and resume.
      </p>
      <h2>Retention and security</h2>
      <p>
        Data is stored with our hosting providers (Vercel, Supabase) and emails are sent via Resend. Resumes are kept in
        private storage and shared only through short-lived links.
      </p>
    </>
  )
}

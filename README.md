# Leadership Connect

Confidential hiring for senior leaders. Employers see an **anonymous summary** of each candidate. Name, contacts, employer names and resume unlock only when the candidate **accepts an invitation** or **applies** to that employer's job, and the candidate can revoke access at any time.

Built from the *HRMS Portal Leadership Connect* spec (Admin / Employer / Employee, Levels 1–5), plus improvements drawn from LinkedIn, Naukri/iimjobs, Instahyre and executive job boards.

## Features

| Area | What it does |
|---|---|
| **Accounts** | Candidate and employer sign-up with consent capture, login by user ID **or** email, forgot password (single-use, 1-hour link), forgot user ID, role-based areas |
| **Admin** | Users (create/edit/deactivate/delete, set or email password resets), employer verification (GSTIN/CIN, email-domain check, approve/reject/suspend with notes), master data (Industry / Function / Department), resume format and required fields, standard questionnaires, all jobs (reactivate expired, edit, close, delete), dashboards and an employer-wise activity report, audit log |
| **Employer** | Company profile, job posting (draft → publish for 30 days, renew, close, confidential postings, screening questionnaires), applicant pipeline (shortlist/select/reject with candidate emails), anonymous candidate search with filters, invitations (message, optional job, 14-day expiry, monthly limit), full profile and resume download once shared, dashboard |
| **Candidate** | Leadership profile (team size, revenue band, span of control, CTC, notice period, education, experience), resume upload (PDF/Word, content-checked), completeness meter, standard printable resume, visibility (Active / Open / Hidden), company blocklist, job search and apply, applications with withdraw, invitations (accept / decline with reason / revoke), dashboard |

**The privacy rule** lives in one file, `src/server/candidate-access.ts`. Every employer read of candidate data goes through it, and every CV view and resume download is audited.

## Tech stack

Next.js 15 (App Router, TypeScript) · PostgreSQL + Prisma · Auth.js · Tailwind CSS v4 + shadcn/ui (Base UI) · Recharts · Resend (email) · Supabase Storage (resumes) · Vitest + Playwright

---

## Run it locally

Requirements: **Node 20+**, **Docker Desktop**.

```bash
npm install
npm run db:up        # starts Postgres on port 5433 (docker-compose.yml)
npx prisma migrate dev
npm run db:seed      # masters, admin and demo accounts, demo jobs
npm run dev          # http://localhost:3000
```

**Demo accounts** (password `Leader@2026`):

| User ID | Role |
|---|---|
| `admin` | Administrator |
| `acme` | Verified employer (Acme Foods) |
| `rahul` | Candidate (upload a resume to reach 100%) |

Locally, emails are not sent. They are stored in the `EmailOutbox` table (`npx prisma studio` to read them, including password-reset links). Resumes are stored in `./storage`.

## Tests: the quality gate

```bash
npm run verify   # typecheck → lint → unit tests → production build → browser tests
```

Unit/integration tests (`tests/unit`) run against a separate `leadership_connect_test` database. Browser tests (`tests/e2e`) drive the built app in Chromium. Each feature has its own files (`f01-…` to `f09-…`), and the whole suite runs before any change is accepted.

`npm run build && npm run screens <outDir> / /login "/admin@admin"` captures light/dark, desktop/mobile screenshots for visual review.

---

## Deploy for free (about 30 minutes)

### 1. Supabase (database + resume storage)
1. Create a project at [supabase.com](https://supabase.com) (free tier). Choose the region closest to your users (e.g. Mumbai).
2. Click **Connect** in the top bar of the project dashboard (connection strings are not under Settings):
   - **ORMs → Prisma** shows both values. Otherwise use **Connection String**: the *Transaction pooler* URI (port 6543) is `DATABASE_URL`, and the *Session pooler* URI (port 5432) is `DIRECT_URL`.
   - `DATABASE_URL` must end with `?pgbouncer=true&connection_limit=1` (one connection per serverless function).
   - Replace `[YOUR-PASSWORD]` with your database password (reset it under **Database → Settings → Database password** if needed).
3. **Storage → New bucket** named `resumes`. Keep it **private** (do not tick “Public”).
4. **Project URL** (`SUPABASE_URL`): shown in the Connect dialog or under **Project Settings → Data API**, e.g. `https://abcdefgh.supabase.co`.
5. **Project Settings → API Keys**: copy a **secret** key (`sb_secret_…`), or the legacy `service_role` key under *Legacy API keys*, as `SUPABASE_SERVICE_ROLE_KEY`. Not the publishable/anon key. Never expose it in the browser; it's only used server-side.

### 2. Resend (email)
1. Sign up at [resend.com](https://resend.com) and create an API key (`RESEND_API_KEY`).
2. Without a domain you can only email your own address, which is fine for testing. To email real users, add and verify your domain, then set `EMAIL_FROM="Leadership Connect <noreply@yourdomain.com>"`.

### 3. Vercel (hosting)
1. Push this folder to a GitHub repository.
2. Import it at [vercel.com/new](https://vercel.com/new).
3. **Build Command**: `npm run build:prod` (applies database migrations, then builds).
4. **Environment variables**: everything in `.env.example`:
   - `AUTH_SECRET`: generate with `npx auth secret`
   - `APP_URL`: your Vercel URL, e.g. `https://leadership-connect.vercel.app`
   - `CRON_SECRET`: any long random string
5. Deploy. `vercel.json` schedules the daily job that expires 30-day postings and 14-day invitations.

### 4. Create your admin account
From your computer, pointing at the production database:

```bash
# PowerShell
$env:DATABASE_URL="<DIRECT_URL value>"; $env:SEED_ADMIN_PASSWORD="<a strong password>"; $env:SEED_DEMO="false"; npx prisma db seed
```

This creates the master data and the `admin` user, **without** demo accounts. Sign in and change the admin email under *Users*.

---

## Before handling real candidates

- [ ] **Upgrade hosting**: Vercel Hobby is for non-commercial use (Pro ≈ $20/mo). Supabase Free pauses after a week of inactivity and has no daily backups (Pro ≈ $25/mo).
- [ ] **Own domain** verified in Resend, and set as the Vercel domain.
- [ ] **Legal review** of `/privacy` and `/terms` (templates aligned with India’s DPDP Act 2023), and appoint a grievance contact.
- [ ] **Rate limiting** on login and password reset, e.g. Upstash Ratelimit (free tier).
- [ ] **Error monitoring**, e.g. Sentry (free tier).
- [ ] Set each employer’s **monthly invitation limit** to suit your business model (default 50).

## Project structure

```
prisma/              schema, migrations, seed
src/app/             routes: (auth), admin, employer, candidate, api (auth, files, cron)
src/server/          domain logic (accounts, jobs, applications, invites, candidate-access, stats …)
src/components/      shared UI (app shell, forms, charts, standard resume, anonymous profile)
src/lib/             validation schemas, labels, navigation
tests/unit, tests/e2e
```

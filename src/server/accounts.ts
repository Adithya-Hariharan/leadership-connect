import { Prisma } from "@prisma/client"
import { db } from "@/lib/db"
import {
  type ActionResult,
  candidateSignupSchema,
  employerSignupSchema,
  zodFail,
} from "@/lib/validation"
import { hashPassword } from "@/server/password"
import { appUrl, sendEmail } from "@/server/mailer"

async function uniquenessError(username: string, email: string): Promise<ActionResult<never> | null> {
  const clash = await db.user.findFirst({ where: { OR: [{ username }, { email }] }, select: { username: true, email: true } })
  if (!clash) return null
  const fieldErrors: Record<string, string[]> = {}
  if (clash.username === username) fieldErrors.username = ["This user ID is taken"]
  if (clash.email === email) fieldErrors.email = ["An account with this email already exists"]
  return { ok: false, error: "Account already exists", fieldErrors }
}

export async function registerCandidate(input: unknown): Promise<ActionResult<{ userId: string }>> {
  const parsed = candidateSignupSchema.safeParse(input)
  if (!parsed.success) return zodFail(parsed.error)
  const { fullName, username, email, password } = parsed.data
  const clash = await uniquenessError(username, email)
  if (clash) return clash
  try {
    const user = await db.user.create({
      data: {
        username,
        email,
        passwordHash: await hashPassword(password),
        role: "CANDIDATE",
        consentAt: new Date(),
        candidate: { create: { fullName } },
      },
    })
    await sendEmail({
      to: email,
      subject: "Welcome to Leadership Connect",
      heading: `Welcome, ${fullName}`,
      body: [
        `Your user ID is ${username}.`,
        "Complete your profile so employers can find you. Employers only see an anonymous summary until you accept their invitation.",
      ],
      cta: { label: "Complete your profile", url: appUrl("/candidate/profile") },
    })
    return { ok: true, data: { userId: user.id } }
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return (await uniquenessError(username, email)) ?? { ok: false, error: "Account already exists" }
    throw e
  }
}

export async function registerEmployer(input: unknown): Promise<ActionResult<{ userId: string }>> {
  const parsed = employerSignupSchema.safeParse(input)
  if (!parsed.success) return zodFail(parsed.error)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- consent is recorded as consentAt
  const { username, email, password, website, consent, ...company } = parsed.data
  const clash = await uniquenessError(username, email)
  if (clash) return clash
  try {
    const user = await db.user.create({
      data: {
        username,
        email,
        passwordHash: await hashPassword(password),
        role: "EMPLOYER",
        consentAt: new Date(),
        employer: { create: { ...company, website: website || null } },
      },
    })
    await sendEmail({
      to: email,
      subject: "Your employer account is under review",
      heading: "Thanks for registering",
      body: [
        `We have received the registration for ${company.companyName}. Your user ID is ${username}.`,
        "An administrator will verify your company details. You can post jobs and search candidates once approved.",
      ],
    })
    const admins = await db.user.findMany({ where: { role: "ADMIN", isActive: true }, select: { email: true } })
    await Promise.all(
      admins.map((a) =>
        sendEmail({
          to: a.email,
          subject: `New employer awaiting approval: ${company.companyName}`,
          heading: "New employer registration",
          body: [`${company.companyName} (${company.gstOrCin}) registered with ${email}.`],
          cta: { label: "Review employers", url: appUrl("/admin/employers") },
        }),
      ),
    )
    return { ok: true, data: { userId: user.id } }
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return (await uniquenessError(username, email)) ?? { ok: false, error: "Account already exists" }
    throw e
  }
}

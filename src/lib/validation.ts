import { z } from "zod"

// Shared by client forms and server actions.

export const FREE_EMAIL_DOMAINS = [
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.in", "outlook.com", "hotmail.com",
  "live.com", "rediffmail.com", "icloud.com", "aol.com", "proton.me", "protonmail.com", "zoho.com",
]

const username = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "At least 3 characters")
  .max(30, "At most 30 characters")
  .regex(/^[a-z0-9._]+$/, "Only letters, numbers, dots and underscores")

const email = z.string().trim().toLowerCase().email("Enter a valid email")

export const passwordSchema = z
  .string()
  .min(8, "At least 8 characters")
  .regex(/[A-Za-z]/, "Include a letter")
  .regex(/[0-9]/, "Include a number")

const consent = z.literal(true, { error: "You must accept the terms and privacy policy" })

export const candidateSignupSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  username,
  email,
  password: passwordSchema,
  consent,
})
export type CandidateSignup = z.infer<typeof candidateSignupSchema>

// GSTIN: 15 chars; CIN: 21 chars
const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/
const CIN = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/

export const employerSignupSchema = z.object({
  companyName: z.string().trim().min(2, "Enter the company name").max(120),
  contactName: z.string().trim().min(2, "Enter the contact person's name").max(100),
  contactPhone: z.string().trim().regex(/^\+?[0-9 -]{10,15}$/, "Enter a valid phone number"),
  website: z.union([z.literal(""), z.string().trim().url("Enter a full URL, e.g. https://acme.com")]).optional(),
  gstOrCin: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => GSTIN.test(v) || CIN.test(v), "Enter a valid 15-character GSTIN or 21-character CIN"),
  username,
  email: email.refine(
    (v) => !FREE_EMAIL_DOMAINS.includes(v.split("@")[1] ?? ""),
    "Use your company email address, not a personal one",
  ),
  password: passwordSchema,
  consent,
})
export type EmployerSignup = z.infer<typeof employerSignupSchema>

export const adminCreateUserSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("CANDIDATE"), fullName: z.string().trim().min(2, "Enter the full name").max(100), username, email, password: passwordSchema }),
  z.object({
    role: z.literal("EMPLOYER"),
    companyName: z.string().trim().min(2, "Enter the company name").max(120),
    contactName: z.string().trim().min(2, "Enter the contact name").max(100),
    contactPhone: z.string().trim().regex(/^\+?[0-9 -]{10,15}$/, "Enter a valid phone number"),
    gstOrCin: z.string().trim().toUpperCase().refine((v) => GSTIN.test(v) || CIN.test(v), "Enter a valid GSTIN or CIN"),
    username,
    email,
    password: passwordSchema,
  }),
  z.object({ role: z.literal("ADMIN"), username, email, password: passwordSchema }),
])
export type AdminCreateUser = z.infer<typeof adminCreateUserSchema>

export const companyProfileSchema = z.object({
  companyName: z.string().trim().min(2, "Enter the company name").max(120),
  contactName: z.string().trim().min(2, "Enter the contact person's name").max(100),
  contactPhone: z.string().trim().regex(/^\+?[0-9 -]{10,15}$/, "Enter a valid phone number"),
  website: z.union([z.literal(""), z.string().trim().url("Enter a full URL, e.g. https://acme.com")]).optional(),
  gstOrCin: z.string().trim().toUpperCase().refine((v) => GSTIN.test(v) || CIN.test(v), "Enter a valid 15-character GSTIN or 21-character CIN"),
  industryId: z.string().optional(),
  companySize: z.enum(["STARTUP", "SMALL", "MID", "LARGE", "ENTERPRISE"]).optional(),
})
export type CompanyProfile = z.infer<typeof companyProfileSchema>

export const adminUpdateUserSchema = z.object({ username, email, isActive: z.boolean() })

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your user ID or email"),
  password: z.string().min(1, "Enter your password"),
})

export const forgotSchema = z.object({ email })
export const resetPasswordSchema = z
  .object({ token: z.string().min(10), password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" })

export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> }

/** Like zodFail, but keeps nested paths ("questions.0.text") for list editors. */
export function zodFailDeep(error: z.ZodError): ActionResult<never> {
  const fieldErrors: Record<string, string[]> = {}
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form"
    ;(fieldErrors[key] ??= []).push(issue.message)
  }
  return { ok: false, error: error.issues[0]?.message ?? "Please fix the highlighted fields", fieldErrors }
}

export function zodFail(error: z.ZodError): ActionResult<never> {
  return { ok: false, error: "Please fix the highlighted fields", fieldErrors: z.flattenError(error).fieldErrors as Record<string, string[]> }
}

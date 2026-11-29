import { z } from "zod"

// Form inputs arrive as strings; blank means "not provided" (stored as null).
const blankToUndef = (v: unknown) => (v === "" || v === null ? undefined : v)
const optNumber = (min: number, max: number, int = true) =>
  z.preprocess(
    (v) => (blankToUndef(v) === undefined ? undefined : Number(v)),
    (int ? z.number().int("Whole numbers only") : z.number()).min(min, `Minimum ${min}`).max(max, `Maximum ${max}`).optional(),
  )
const optText = (max: number) => z.preprocess(blankToUndef, z.string().trim().max(max, `At most ${max} characters`).optional())
const tags = (max: number, label: string) =>
  z.array(z.string().trim().min(1).max(60)).max(max, `At most ${max} ${label}`).transform((a) => [...new Set(a)])

export const REVENUE_BANDS = ["UNDER_10_CR", "CR_10_50", "CR_50_100", "CR_100_500", "CR_500_1000", "ABOVE_1000_CR"] as const
export const COMPANY_SIZES = ["STARTUP", "SMALL", "MID", "LARGE", "ENTERPRISE"] as const

const thisYear = new Date().getFullYear()

export const personalSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  phone: z.preprocess(blankToUndef, z.string().trim().regex(/^\+?[0-9 -]{10,15}$/, "Enter a valid phone number").optional()),
  dateOfBirth: z.preprocess(
    blankToUndef,
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date picker").refine((d) => {
      const age = (Date.now() - new Date(d).getTime()) / (365.25 * 864e5)
      return age >= 18 && age <= 85
    }, "Enter a valid date of birth").optional(),
  ),
  headline: optText(120),
  summary: optText(2000),
  currentLocation: optText(80),
  preferredLocations: tags(10, "locations"),
  languages: tags(15, "languages"),
})
export type PersonalInput = z.input<typeof personalSchema>

export const careerSchema = z.object({
  experienceYears: optNumber(0, 60),
  experienceMonths: optNumber(0, 11),
  currentCtcLakhs: optNumber(0, 10000, false),
  expectedCtcLakhs: optNumber(0, 10000, false),
  noticePeriodDays: optNumber(0, 365),
  teamDirect: optNumber(0, 100000),
  teamIndirect: optNumber(0, 10000000),
  revenueBand: z.preprocess(blankToUndef, z.enum(REVENUE_BANDS).optional()),
  spanOfControl: optText(200),
  industryId: optText(40),
  functionId: optText(40),
  departmentId: optText(40),
})
export type CareerInput = z.input<typeof careerSchema>

export const educationSchema = z.object({
  id: z.string().optional(),
  qualification: z.string().trim().min(2, "Enter the qualification").max(100),
  specialization: optText(100),
  university: z.string().trim().min(2, "Enter the university or institute").max(150),
  passingYear: z.preprocess((v) => Number(v), z.number().int().min(1950, "Enter a valid year").max(thisYear + 5, "Enter a valid year")),
})
export type EducationInput = z.input<typeof educationSchema>

const month = z.string().regex(/^\d{4}-\d{2}$/, "Choose a month")
export const experienceSchema = z
  .object({
    id: z.string().optional(),
    company: z.string().trim().min(2, "Enter the company").max(120),
    designation: z.string().trim().min(2, "Enter the designation").max(120),
    companyIndustryId: optText(40),
    companySize: z.preprocess(blankToUndef, z.enum(COMPANY_SIZES).optional()),
    startMonth: month,
    endMonth: z.preprocess(blankToUndef, month.optional()),
    isCurrent: z.boolean(),
  })
  .refine((v) => v.isCurrent || !!v.endMonth, { path: ["endMonth"], message: "Choose an end month or mark as current" })
  .refine((v) => v.isCurrent || !v.endMonth || v.endMonth >= v.startMonth, { path: ["endMonth"], message: "End must be after start" })
  .refine((v) => v.startMonth <= new Date().toISOString().slice(0, 7), { path: ["startMonth"], message: "Start can’t be in the future" })
export type ExperienceInput = z.input<typeof experienceSchema>

export const privacySchema = z.object({
  visibility: z.enum(["ACTIVE", "OPEN", "HIDDEN"]),
  blockedCompanies: tags(50, "companies"),
})
export type PrivacyInput = z.input<typeof privacySchema>

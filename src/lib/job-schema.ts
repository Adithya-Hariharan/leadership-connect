import { z } from "zod"

const blankToUndef = (v: unknown) => (v === "" || v === null ? undefined : v)
const optNum = (max: number, int = true) =>
  z.preprocess(
    (v) => (blankToUndef(v) === undefined ? undefined : Number(v)),
    (int ? z.number().int("Whole numbers only") : z.number()).min(0, "Can’t be negative").max(max, `Maximum ${max}`).optional(),
  )
const optId = z.preprocess(blankToUndef, z.string().max(40).optional())

export const JOB_VALIDITY_DAYS = 30

export const jobSchema = z
  .object({
    title: z.string().trim().min(3, "Enter a job title").max(120),
    description: z.string().trim().min(30, "Describe the role in at least 30 characters").max(10000),
    location: z.string().trim().min(2, "Enter a location").max(120),
    minExperienceYears: optNum(60),
    maxExperienceYears: optNum(60),
    ctcMinLakhs: optNum(10000, false),
    ctcMaxLakhs: optNum(10000, false),
    industryId: optId,
    functionId: optId,
    departmentId: optId,
    isConfidential: z.boolean().default(false),
    questionnaireId: optId,
  })
  .refine((v) => v.minExperienceYears === undefined || v.maxExperienceYears === undefined || v.maxExperienceYears >= v.minExperienceYears, {
    path: ["maxExperienceYears"],
    message: "Must be at least the minimum",
  })
  .refine((v) => v.ctcMinLakhs === undefined || v.ctcMaxLakhs === undefined || v.ctcMaxLakhs >= v.ctcMinLakhs, {
    path: ["ctcMaxLakhs"],
    message: "Must be at least the minimum",
  })
export type JobInput = z.input<typeof jobSchema>

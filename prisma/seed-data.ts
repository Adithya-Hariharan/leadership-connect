import type { PrismaClient } from "@prisma/client"
import bcrypt from "bcryptjs"

export const INDUSTRIES = [
  "FMCG", "Banking & Financial Services", "Information Technology", "Pharmaceuticals & Healthcare",
  "Manufacturing", "Automotive", "Retail & E-commerce", "Telecom", "Energy & Utilities",
  "Consulting", "Real Estate & Infrastructure", "Media & Entertainment", "Logistics", "Education",
]
export const FUNCTIONS = [
  "General Management", "Sales", "Marketing", "Finance", "Human Resources", "Operations",
  "Technology", "Supply Chain", "Legal & Compliance", "Strategy", "Product", "Customer Service",
]
export const DEPARTMENTS = [
  "CXO Office", "Business Unit Leadership", "Regional Leadership", "Corporate Functions",
  "Plant / Site Leadership", "Shared Services", "Research & Development",
]

export const SEED_PASSWORD = "Leader@2026"

export async function seedMasters(db: PrismaClient) {
  const upsertAll = async (names: string[], model: "industry" | "jobFunction" | "department") => {
    for (const [sortOrder, name] of names.entries()) {
      // @ts-expect-error -- the three master models share the same shape
      await db[model].upsert({ where: { name }, update: {}, create: { name, sortOrder } })
    }
  }
  await upsertAll(INDUSTRIES, "industry")
  await upsertAll(FUNCTIONS, "jobFunction")
  await upsertAll(DEPARTMENTS, "department")
}

export async function seedAdmin(db: PrismaClient, password = SEED_PASSWORD) {
  return db.user.upsert({
    where: { username: "admin" },
    update: {},
    create: {
      username: "admin",
      email: "admin@leadershipconnect.local",
      passwordHash: await bcrypt.hash(password, 10),
      role: "ADMIN",
      consentAt: new Date(),
    },
  })
}

/** Demo accounts so the app is explorable right after setup. */
export async function seedDemo(db: PrismaClient) {
  const hash = await bcrypt.hash(SEED_PASSWORD, 10)
  const fmcg = await db.industry.findUniqueOrThrow({ where: { name: "FMCG" } })
  const sales = await db.jobFunction.findUniqueOrThrow({ where: { name: "Sales" } })
  const bu = await db.department.findUniqueOrThrow({ where: { name: "Business Unit Leadership" } })

  await db.user.upsert({
    where: { username: "acme" },
    update: {},
    create: {
      username: "acme",
      email: "talent@acme-foods.example",
      passwordHash: hash,
      role: "EMPLOYER",
      consentAt: new Date(),
      employer: {
        create: {
          companyName: "Acme Foods Pvt Ltd",
          contactName: "Priya Raman",
          contactPhone: "+91 98450 00000",
          gstOrCin: "29ABCDE1234F1Z5",
          website: "https://acme-foods.example",
          industryId: fmcg.id,
          companySize: "LARGE",
          status: "APPROVED",
          approvedAt: new Date(),
        },
      },
    },
  })

  const acme = await db.employerProfile.findFirstOrThrow({ where: { user: { username: "acme" } } })
  const demoJobs = [
    {
      title: "Vice President – Sales (West India)",
      description: "Lead a 600-person general-trade and modern-trade sales organisation across Maharashtra, Gujarat and Goa. Reports to the CEO. Owns ₹1,200 Cr of revenue and the regional P&L.",
      location: "Mumbai", minExperienceYears: 18, maxExperienceYears: 26, ctcMinLakhs: 120, ctcMaxLakhs: 180, functionId: sales.id,
    },
    {
      title: "Chief Supply Chain Officer",
      description: "Own end-to-end supply chain for 6 plants and 40 depots: planning, procurement, manufacturing logistics and distribution. Drive a ₹150 Cr cost programme over three years.",
      location: "Pune", minExperienceYears: 20, maxExperienceYears: 30, ctcMinLakhs: 150, ctcMaxLakhs: 250, isConfidential: true,
    },
  ]
  for (const j of demoJobs) {
    if (await db.job.count({ where: { employerId: acme.id, title: j.title } })) continue
    await db.job.create({
      data: { ...j, employerId: acme.id, industryId: fmcg.id, departmentId: bu.id, status: "ACTIVE", publishedAt: new Date(), expiresAt: new Date(Date.now() + 30 * 864e5) },
    })
  }

  await db.user.upsert({
    where: { username: "rahul" },
    update: {},
    create: {
      username: "rahul",
      email: "rahul.mehta@example.com",
      passwordHash: hash,
      role: "CANDIDATE",
      consentAt: new Date(),
      candidate: {
        create: {
          fullName: "Rahul Mehta",
          phone: "+91 99000 11111",
          dateOfBirth: new Date("1979-04-12"),
          headline: "Sales leader scaling FMCG businesses across South Asia",
          summary: "20+ years building high-performing sales organisations in consumer goods.",
          currentLocation: "Mumbai",
          preferredLocations: ["Mumbai", "Bengaluru", "Dubai"],
          languages: ["English", "Hindi", "Marathi"],
          totalExperienceMonths: 250,
          currentCtcLakhs: 120,
          expectedCtcLakhs: 150,
          noticePeriodDays: 90,
          teamDirect: 12,
          teamIndirect: 850,
          revenueBand: "CR_500_1000",
          spanOfControl: "West & South India, Sri Lanka",
          industryId: fmcg.id,
          functionId: sales.id,
          departmentId: bu.id,
          visibility: "ACTIVE",
          educations: { create: [{ qualification: "MBA", specialization: "Marketing", university: "IIM Ahmedabad", passingYear: 2004 }] },
          experiences: {
            create: [
              { company: "Hindustan Consumer Ltd", designation: "Vice President – Sales", companyIndustryId: fmcg.id, companySize: "ENTERPRISE", startDate: new Date("2016-01-01"), isCurrent: true },
              { company: "Globe Beverages India", designation: "Regional Sales Director", companyIndustryId: fmcg.id, companySize: "LARGE", startDate: new Date("2008-06-01"), endDate: new Date("2015-12-31") },
            ],
          },
        },
      },
    },
  })
}

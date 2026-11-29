import type { Metadata } from "next"
import Link from "next/link"
import { format } from "date-fns"
import { FileText } from "lucide-react"
import { PageHeader } from "@/components/app-shell"
import { buttonVariants } from "@/components/ui/button"
import { masterOptions } from "@/server/masters"
import { profileStatus } from "@/server/profile"
import { currentCandidate } from "@/server/current"
import { CareerForm } from "./career-form"
import { CompletenessCard } from "./completeness-card"
import { EducationSection } from "./education-section"
import { ExperienceSection } from "./experience-section"
import { PersonalForm } from "./personal-form"
import { PrivacyForm } from "./privacy-form"
import { ResumeCard } from "./resume-card"

export const metadata: Metadata = { title: "My profile" }

const ym = (d: Date | null) => (d ? format(d, "yyyy-MM") : "")

export default async function ProfilePage() {
  const { user } = await currentCandidate()
  const [{ profile: p, percent, missing, format: fmt }, options] = await Promise.all([profileStatus(user.id), masterOptions()])
  const required = new Set<string>(fmt.required)

  return (
    <>
      <PageHeader
        title="My profile"
        description="Employers see an anonymous summary built from this profile. Your name, contacts, company names and resume stay hidden until you accept an invitation."
        actions={
          <Link href="/candidate/resume" className={buttonVariants({ variant: "outline" })}>
            <FileText /> View standard resume
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid min-w-0 gap-6">
          <PersonalForm
            required={required}
            initial={{
              fullName: p.fullName,
              phone: p.phone ?? "",
              dateOfBirth: p.dateOfBirth ? format(p.dateOfBirth, "yyyy-MM-dd") : "",
              headline: p.headline ?? "",
              summary: p.summary ?? "",
              currentLocation: p.currentLocation ?? "",
              preferredLocations: p.preferredLocations,
              languages: p.languages,
            }}
          />
          <CareerForm
            required={required}
            options={options}
            initial={{
              experienceYears: p.totalExperienceMonths != null ? String(Math.floor(p.totalExperienceMonths / 12)) : "",
              experienceMonths: p.totalExperienceMonths != null ? String(p.totalExperienceMonths % 12) : "",
              currentCtcLakhs: p.currentCtcLakhs?.toString() ?? "",
              expectedCtcLakhs: p.expectedCtcLakhs?.toString() ?? "",
              noticePeriodDays: p.noticePeriodDays?.toString() ?? "",
              teamDirect: p.teamDirect?.toString() ?? "",
              teamIndirect: p.teamIndirect?.toString() ?? "",
              revenueBand: p.revenueBand ?? "",
              spanOfControl: p.spanOfControl ?? "",
              industryId: p.industryId ?? "",
              functionId: p.functionId ?? "",
              departmentId: p.departmentId ?? "",
            }}
          />
          <ExperienceSection
            industries={options.industries}
            rows={p.experiences.map((e) => ({
              id: e.id,
              company: e.company,
              designation: e.designation,
              companyIndustryId: e.companyIndustryId ?? "",
              companyIndustry: e.companyIndustry?.name ?? null,
              companySize: e.companySize ?? "",
              startMonth: ym(e.startDate),
              endMonth: ym(e.endDate),
              isCurrent: e.isCurrent,
            }))}
          />
          <EducationSection
            rows={p.educations.map((e) => ({
              id: e.id,
              qualification: e.qualification,
              specialization: e.specialization ?? "",
              university: e.university,
              passingYear: String(e.passingYear),
            }))}
          />
          <ResumeCard fileName={p.resumeFileName} uploadedAt={p.resumeUploadedAt?.toISOString() ?? null} />
          <PrivacyForm initial={{ visibility: p.visibility, blockedCompanies: p.blockedCompanies }} />
        </div>
        <div className="lg:sticky lg:top-20 lg:self-start">
          <CompletenessCard percent={percent} missing={missing} />
        </div>
      </div>
    </>
  )
}

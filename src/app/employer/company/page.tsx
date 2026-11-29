import type { Metadata } from "next"
import { PageHeader } from "@/components/app-shell"
import { masterOptions } from "@/server/masters"
import { currentEmployer } from "@/server/current"
import { CompanyForm } from "./company-form"

export const metadata: Metadata = { title: "Company profile" }

export default async function CompanyPage() {
  const [{ employer }, options] = await Promise.all([currentEmployer(), masterOptions()])
  return (
    <>
      <PageHeader
        title="Company profile"
        description="Shown to candidates on your job postings (unless a posting is confidential). Changing your GSTIN/CIN sends your account back for verification."
      />
      <CompanyForm
        industries={options.industries}
        status={employer.status}
        initial={{
          companyName: employer.companyName,
          contactName: employer.contactName,
          contactPhone: employer.contactPhone,
          website: employer.website ?? "",
          gstOrCin: employer.gstOrCin,
          industryId: employer.industryId ?? "",
          companySize: employer.companySize ?? undefined,
        }}
      />
    </>
  )
}

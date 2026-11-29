"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { requireUser } from "@/auth"
import { updateCompanyProfile } from "@/server/employers"
import { employerJobAction, saveJob } from "@/server/jobs"
import { type ApplicationStatus } from "@prisma/client"
import { setApplicationStatus } from "@/server/applications"
import { resumeDownloadUrl } from "@/server/candidate-access"
import { cancelInvite, sendInvite } from "@/server/invites"
import { deleteQuestionnaire, saveQuestionnaire } from "@/server/questionnaires"

export async function saveQuestionnaireAction(input: unknown, id?: string) {
  const me = await requireUser("EMPLOYER")
  const result = await saveQuestionnaire(me, input, id)
  if (!result.ok) return result
  revalidatePath("/employer/questionnaires")
  redirect("/employer/questionnaires")
}

export async function deleteQuestionnaireAction(id: string) {
  const me = await requireUser("EMPLOYER")
  const result = await deleteQuestionnaire(me, id)
  if (result.ok) revalidatePath("/employer/questionnaires")
  return result
}

export async function setApplicationStatusAction(applicationId: string, status: ApplicationStatus) {
  const me = await requireUser("EMPLOYER")
  const result = await setApplicationStatus(me.id, applicationId, status)
  if (result.ok) revalidatePath("/employer", "layout")
  return result
}

export async function sendInviteAction(input: unknown) {
  const me = await requireUser("EMPLOYER")
  const result = await sendInvite(me.id, input)
  if (result.ok) revalidatePath("/employer", "layout")
  return result
}

export async function cancelInviteAction(inviteId: string) {
  const me = await requireUser("EMPLOYER")
  const result = await cancelInvite(me.id, inviteId)
  if (result.ok) revalidatePath("/employer", "layout")
  return result
}

export async function resumeDownloadAction(candidateId: string) {
  const me = await requireUser("EMPLOYER")
  return resumeDownloadUrl(me.id, candidateId)
}

export async function saveJobAction(input: unknown, opts: { id?: string; publish: boolean }) {
  const me = await requireUser("EMPLOYER")
  const result = await saveJob(me.id, input, opts)
  if (!result.ok) return result
  revalidatePath("/employer", "layout")
  redirect(`/employer/jobs/${result.data!.jobId}?saved=${opts.publish ? "published" : "saved"}`)
}

export async function jobAction(id: string, action: "close" | "renew" | "delete") {
  const me = await requireUser("EMPLOYER")
  const result = await employerJobAction(me.id, id, action)
  if (!result.ok) return result
  revalidatePath("/employer", "layout")
  if (action === "delete") redirect("/employer/jobs")
  return result
}

// Every action re-checks the role: server actions are public HTTP endpoints.
const employer = () => requireUser("EMPLOYER")

export async function updateCompanyAction(input: unknown) {
  const me = await employer()
  const result = await updateCompanyProfile(me.id, input)
  if (result.ok) revalidatePath("/employer", "layout")
  return result
}

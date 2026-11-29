"use server"

import { revalidatePath } from "next/cache"
import { requireUser } from "@/auth"
import type { ActionResult } from "@/lib/validation"
import { applyToJob, withdrawApplication } from "@/server/applications"
import { respondToInvite, revokeInvite } from "@/server/invites"
import {
  deleteEducation,
  deleteExperience,
  removeResume,
  saveEducation,
  saveExperience,
  updateCareer,
  updatePersonal,
  updatePrivacy,
  uploadResume,
} from "@/server/profile"

// Every action re-checks the role: server actions are public HTTP endpoints.
const candidate = () => requireUser("CANDIDATE")

async function run(fn: (userId: string) => Promise<ActionResult>) {
  const me = await candidate()
  const result = await fn(me.id)
  if (result.ok) revalidatePath("/candidate", "layout")
  return result
}

export const updatePersonalAction = async (input: unknown) => run((id) => updatePersonal(id, input))
export const updateCareerAction = async (input: unknown) => run((id) => updateCareer(id, input))
export const saveEducationAction = async (input: unknown) => run((id) => saveEducation(id, input))
export const deleteEducationAction = async (eduId: string) => run((id) => deleteEducation(id, eduId))
export const saveExperienceAction = async (input: unknown) => run((id) => saveExperience(id, input))
export const deleteExperienceAction = async (expId: string) => run((id) => deleteExperience(id, expId))
export const updatePrivacyAction = async (input: unknown) => run((id) => updatePrivacy(id, input))
export const uploadResumeAction = async (form: FormData) => run((id) => uploadResume(id, form.get("resume") as File | null))
export const removeResumeAction = async () => run((id) => removeResume(id))
export const applyAction = async (jobId: string, answers: Record<string, string>) => run((id) => applyToJob(id, jobId, answers))
export const withdrawAction = async (applicationId: string) => run((id) => withdrawApplication(id, applicationId))
export const acceptInviteAction = async (inviteId: string) => run((id) => respondToInvite(id, inviteId, "accept"))
export const declineInviteAction = async (inviteId: string, reason: string) => run((id) => respondToInvite(id, inviteId, "decline", reason))
export const revokeInviteAction = async (inviteId: string) => run((id) => revokeInvite(id, inviteId))

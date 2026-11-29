"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { requireUser } from "@/auth"
import type { ActionResult } from "@/lib/validation"
import {
  type MasterKind,
  MASTER_KINDS,
  createMaster,
  deleteMaster,
  moveMaster,
  renameMaster,
  setMasterActive,
} from "@/server/masters"
import {
  adminCreateUser,
  adminDeleteUser,
  adminSendResetLink,
  adminSetPassword,
  adminUpdateUser,
} from "@/server/users-admin"

import type { EmployerStatus } from "@prisma/client"
import { setEmployerStatus, setInviteLimit } from "@/server/employers"
import { saveResumeFormat } from "@/server/resume-format"
import { adminEditJob, adminJobAction } from "@/server/jobs"
import { deleteQuestionnaire, saveQuestionnaire } from "@/server/questionnaires"

export async function adminSaveQuestionnaireAction(input: unknown, id?: string) {
  const me = await requireUser("ADMIN")
  const result = await saveQuestionnaire(me, input, id)
  if (!result.ok) return result
  revalidatePath("/admin/questionnaires")
  redirect("/admin/questionnaires")
}

export async function adminDeleteQuestionnaireAction(id: string) {
  const me = await requireUser("ADMIN")
  const result = await deleteQuestionnaire(me, id)
  if (result.ok) revalidatePath("/admin/questionnaires")
  return result
}

export async function adminJobActionAction(id: string, action: "reactivate" | "close" | "delete") {
  const me = await requireUser("ADMIN")
  const result = await adminJobAction(me.id, id, action)
  if (result.ok) revalidatePath("/admin/jobs", "layout")
  return result
}

export async function adminEditJobAction(id: string, input: unknown) {
  const me = await requireUser("ADMIN")
  const result = await adminEditJob(me.id, id, input)
  if (result.ok) revalidatePath("/admin/jobs", "layout")
  return result
}

export async function saveResumeFormatAction(input: unknown) {
  await requireUser("ADMIN")
  const result = await saveResumeFormat(input)
  if (result.ok) revalidatePath("/", "layout")
  return result
}

// Every action re-checks the role: server actions are public HTTP endpoints.
const admin = () => requireUser("ADMIN")

function kindOf(kind: string): MasterKind {
  if (!MASTER_KINDS.includes(kind as MasterKind)) throw new Error("Unknown master kind")
  return kind as MasterKind
}

async function done<T extends ActionResult<unknown>>(result: T, path: string) {
  if (result.ok) revalidatePath(path)
  return result
}

export async function createMasterAction(kind: string, name: string) {
  await admin()
  return done(await createMaster(kindOf(kind), name), "/admin/masters")
}
export async function renameMasterAction(kind: string, id: string, name: string) {
  await admin()
  return done(await renameMaster(kindOf(kind), id, name), "/admin/masters")
}
export async function setMasterActiveAction(kind: string, id: string, active: boolean) {
  await admin()
  return done(await setMasterActive(kindOf(kind), id, active), "/admin/masters")
}
export async function moveMasterAction(kind: string, id: string, direction: "up" | "down") {
  await admin()
  return done(await moveMaster(kindOf(kind), id, direction), "/admin/masters")
}
export async function deleteMasterAction(kind: string, id: string) {
  await admin()
  return done(await deleteMaster(kindOf(kind), id), "/admin/masters")
}

export async function setEmployerStatusAction(employerId: string, status: EmployerStatus, note?: string) {
  const me = await admin()
  const result = await setEmployerStatus(me.id, employerId, status, note)
  if (result.ok) revalidatePath("/admin", "layout")
  return result
}
export async function setInviteLimitAction(employerId: string, limit: number) {
  const me = await admin()
  return done(await setInviteLimit(me.id, employerId, limit), `/admin/employers/${employerId}`)
}

export async function createUserAction(input: unknown) {
  const me = await admin()
  const result = await adminCreateUser(me.id, input)
  if (!result.ok) return result
  revalidatePath("/admin/users")
  redirect(`/admin/users/${result.data!.userId}?created=1`)
}
export async function updateUserAction(userId: string, input: unknown) {
  const me = await admin()
  return done(await adminUpdateUser(me.id, userId, input), `/admin/users/${userId}`)
}
export async function setPasswordAction(userId: string, password: string) {
  const me = await admin()
  return adminSetPassword(me.id, userId, password)
}
export async function sendResetLinkAction(userId: string) {
  const me = await admin()
  return adminSendResetLink(me.id, userId)
}
export async function deleteUserAction(userId: string) {
  const me = await admin()
  const result = await adminDeleteUser(me.id, userId)
  if (!result.ok) return result
  revalidatePath("/admin/users")
  redirect("/admin/users")
}

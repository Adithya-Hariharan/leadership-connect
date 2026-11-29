import NextAuth, { CredentialsSignin } from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { redirect } from "next/navigation"
import type { Role } from "@prisma/client"
import { authConfig } from "@/auth.config"
import { db } from "@/lib/db"
import { verifyPassword } from "@/server/password"

class InactiveAccount extends CredentialsSignin {
  code = "inactive"
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  logger: {
    // Wrong passwords are an expected outcome, not a server error
    error(error) {
      // `type` survives minification; class names do not
      if ((error as { type?: string }).type === "CredentialsSignin") return
      console.error(error)
    },
  },
  providers: [
    Credentials({
      credentials: { identifier: {}, password: {} },
      async authorize(raw) {
        const identifier = String(raw?.identifier ?? "").trim().toLowerCase()
        const password = String(raw?.password ?? "")
        if (!identifier || !password) return null
        const user = await db.user.findFirst({
          where: { OR: [{ email: identifier }, { username: identifier }] },
        })
        if (!user || !(await verifyPassword(password, user.passwordHash))) return null
        if (!user.isActive) throw new InactiveAccount()
        await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })
        return { id: user.id, email: user.email, name: user.username, role: user.role, username: user.username }
      },
    }),
  ],
})

/** For server components/actions: returns the session user or redirects. */
export async function requireUser(role?: Role) {
  const session = await auth()
  if (!session?.user) redirect("/login")
  if (role && session.user.role !== role) redirect("/")
  return session.user
}

import type { NextAuthConfig } from "next-auth"
import type { Role } from "@prisma/client"

const ROLE_HOME: Record<Role, string> = {
  ADMIN: "/admin",
  EMPLOYER: "/employer",
  CANDIDATE: "/candidate",
}
export const homeFor = (role: Role) => ROLE_HOME[role]

const PROTECTED: [prefix: string, role: Role][] = [
  ["/admin", "ADMIN"],
  ["/employer", "EMPLOYER"],
  ["/candidate", "CANDIDATE"],
]

/** Edge-safe config shared by middleware (no database access here). */
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt" },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const path = request.nextUrl.pathname
      const rule = PROTECTED.find(([prefix]) => path === prefix || path.startsWith(prefix + "/"))
      if (!rule) return true
      const role = auth?.user?.role
      if (!role) return false // redirects to /login
      if (role !== rule[1]) return Response.redirect(new URL(homeFor(role), request.nextUrl))
      return true
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id!
        token.role = user.role
        token.username = user.username
      }
      return token
    },
    session({ session, token }) {
      session.user.id = token.id as string
      session.user.role = token.role as Role
      session.user.username = token.username as string
      return session
    },
  },
} satisfies NextAuthConfig

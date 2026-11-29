import type { Role } from "@prisma/client"

export type NavItem = { href: string; label: string; icon: string }

// Icon names map to lucide components in components/app-shell-nav.tsx
export const NAV: Record<Role, NavItem[]> = {
  ADMIN: [
    { href: "/admin", label: "Overview", icon: "layout" },
    { href: "/admin/activity", label: "Employer activity", icon: "chart" },
    { href: "/admin/users", label: "Users", icon: "users" },
    { href: "/admin/employers", label: "Employers", icon: "shield" },
    { href: "/admin/jobs", label: "Jobs", icon: "jobs" },
    { href: "/admin/questionnaires", label: "Questionnaires", icon: "questionnaire" },
    { href: "/admin/masters", label: "Master data", icon: "masters" },
    { href: "/admin/resume-format", label: "Resume format", icon: "resume" },
  ],
  EMPLOYER: [
    { href: "/employer", label: "Overview", icon: "layout" },
    { href: "/employer/search", label: "Search leaders", icon: "search" },
    { href: "/employer/invites", label: "Invitations", icon: "mail" },
    { href: "/employer/jobs", label: "Jobs", icon: "jobs" },
    { href: "/employer/questionnaires", label: "Questionnaires", icon: "questionnaire" },
    { href: "/employer/company", label: "Company profile", icon: "user" },
  ],
  CANDIDATE: [
    { href: "/candidate", label: "Overview", icon: "layout" },
    { href: "/candidate/jobs", label: "Find jobs", icon: "search" },
    { href: "/candidate/applications", label: "Applications", icon: "send" },
    { href: "/candidate/invitations", label: "Invitations", icon: "inbox" },
    { href: "/candidate/profile", label: "My profile", icon: "user" },
    { href: "/candidate/resume", label: "Standard resume", icon: "resume" },
  ],
}

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Administrator",
  EMPLOYER: "Employer",
  CANDIDATE: "Candidate",
}

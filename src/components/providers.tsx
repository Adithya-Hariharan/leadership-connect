"use client"

import { ThemeProvider } from "next-themes"
import { Toaster } from "@/components/ui/sonner"

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
      {/* Bottom-right: top-right toasts covered the header's Sign out button */}
      <Toaster richColors position="bottom-right" />
    </ThemeProvider>
  )
}

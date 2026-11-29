import type { Metadata } from "next"
import { Fraunces, Inter } from "next/font/google"
import { Providers } from "@/components/providers"
import "./globals.css"

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] })
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], axes: ["opsz"] })

export const metadata: Metadata = {
  title: { default: "Leadership Connect", template: "%s · Leadership Connect" },
  description: "Confidential hiring for senior leaders. Employers see an anonymous summary until you accept.",
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${fraunces.variable}`}>
      <body className="min-h-dvh bg-background">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}

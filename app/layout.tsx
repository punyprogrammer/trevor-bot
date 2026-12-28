import { ClerkProvider } from "@clerk/nextjs"
import { shadcn } from "@clerk/ui/themes"
import { Geist, Geist_Mono } from "next/font/google"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/toast"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" })

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontMono.variable,
        "font-sans",
        geist.variable
      )}
    >
      <body>
        <ClerkProvider
          appearance={{
            theme: shadcn,
            cssLayerName: "components",
            variables: {
              colorBackground: "var(--popover)",
              colorForeground: "var(--popover-foreground)",
              colorInput: "var(--surface)",
              colorInputForeground: "var(--foreground)",
              colorRing: "color-mix(in srgb, var(--ring) 30%, transparent)",
              borderRadius: "var(--radius)",
              fontFamily: "var(--font-sans)",
            },
            elements: {
              input: "bg-surface dark:bg-surface",
              cardBox: "rounded-2xl shadow-xl border",
              formButtonPrimary: "rounded-full font-[550] tracking-[-0.2px]",
              socialButtonsBlockButton: "rounded-full",
            },
          }}
        >
          <ThemeProvider>
            <TooltipProvider>
              <Toaster>{children}</Toaster>
            </TooltipProvider>
          </ThemeProvider>
        </ClerkProvider>
      </body>
    </html>
  )
}

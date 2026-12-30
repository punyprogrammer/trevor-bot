"use client"

import { MonitorIcon } from "lucide-react"
import { createContext, use, useState, type ReactNode } from "react"

import { Button } from "@/components/ui/button"

// Shares the desktop panel's open state between the header toggle and the
// panel layout, which is composed in a Server Component.
const DesktopPanelContext = createContext({
  open: false,
  toggle: () => {},
})

export function DesktopPanelProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)

  return (
    <DesktopPanelContext value={{ open, toggle: () => setOpen(!open) }}>
      {children}
    </DesktopPanelContext>
  )
}

export function DesktopPanelToggle() {
  const { open, toggle } = use(DesktopPanelContext)

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label="Desktop"
      aria-expanded={open}
      onClick={toggle}
    >
      <MonitorIcon />
    </Button>
  )
}

export function DesktopPanelContent({ children }: { children: ReactNode }) {
  const { open } = use(DesktopPanelContext)
  return open ? children : null
}

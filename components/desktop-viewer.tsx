"use client"

import type RFB from "@novnc/novnc"
import { Maximize2Icon, MonitorIcon, XIcon } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"

import { connectDesktop } from "@/actions/desktop"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Spinner } from "@/components/ui/spinner"

type Status =
  | { state: "connecting" }
  | { state: "connected" }
  | { state: "error"; message: string }

export function DesktopViewer({ botId }: { botId: string }) {
  const [status, setStatus] = useState<Status>({ state: "connecting" })
  const [attempt, setAttempt] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)

  // One VNC connection lives in this element, which moves between the
  // panel and the dialog so switching views never reconnects.
  const screenRef = useRef<HTMLDivElement | null>(null)
  const rfbRef = useRef<RFB | null>(null)
  const panelSlotRef = useRef<HTMLDivElement | null>(null)
  const dialogSlotRef = useRef<HTMLDivElement | null>(null)

  const placeScreen = useCallback(() => {
    const screen = screenRef.current
    const slot = dialogSlotRef.current ?? panelSlotRef.current
    if (!screen || !slot) return
    if (screen.parentElement !== slot) slot.appendChild(screen)

    const rfb = rfbRef.current
    if (!rfb) return
    rfb.viewOnly = !dialogSlotRef.current
    if (dialogSlotRef.current) rfb.focus({ preventScroll: true })
  }, [])

  const attachPanelSlot = useCallback(
    (slot: HTMLDivElement | null) => {
      panelSlotRef.current = slot
      if (slot) placeScreen()
    },
    [placeScreen]
  )

  const attachDialogSlot = useCallback(
    (slot: HTMLDivElement | null) => {
      dialogSlotRef.current = slot
      placeScreen()
    },
    [placeScreen]
  )

  useEffect(() => {
    let cancelled = false
    let connected = false
    let rfb: RFB | undefined

    const screen = document.createElement("div")
    screen.className = "size-full overflow-hidden"
    screenRef.current = screen
    placeScreen()

    const fail = (message: string) => {
      if (cancelled) return
      rfbRef.current = null
      setFullscreen(false)
      setStatus({ state: "error", message })
    }

    async function connect() {
      try {
        // noVNC needs browser APIs as soon as it loads.
        const [{ default: RFB }, result] = await Promise.all([
          import("@novnc/novnc"),
          connectDesktop(botId),
        ])
        if (cancelled) return
        if ("error" in result) return fail(result.error)

        rfb = new RFB(screen, result.url, { shared: true })
        rfb.scaleViewport = true
        rfb.background = "transparent"
        rfb.viewOnly = true
        rfbRef.current = rfb

        rfb.addEventListener("connect", () => {
          if (cancelled) return
          connected = true
          setStatus({ state: "connected" })
          placeScreen()
        })
        rfb.addEventListener("disconnect", () =>
          fail(
            connected
              ? "The connection to the desktop was closed."
              : "Couldn't connect to the desktop."
          )
        )
      } catch (error) {
        console.error("Desktop connection error:", error)
        fail("Couldn't connect to the desktop.")
      }
    }

    // Deferred so React's development remount doesn't connect twice.
    const timer = setTimeout(connect)
    return () => {
      cancelled = true
      clearTimeout(timer)
      rfbRef.current = null
      if (rfb && screen.childElementCount > 0) rfb.disconnect()
      screen.remove()
      screenRef.current = null
    }
  }, [botId, attempt, placeScreen])

  function reconnect() {
    setStatus({ state: "connecting" })
    setAttempt((value) => value + 1)
  }

  return (
    <Dialog
      open={fullscreen}
      disablePointerDismissal
      onOpenChange={(open, details) => {
        // Escape, other hotkeys, and stray input belong to the desktop.
        // Only the close button dismisses the dialog.
        if (!open && details.reason !== "close-press") {
          details.cancel()
          return
        }
        setFullscreen(open)
      }}
    >
      <div className="relative size-full overflow-hidden bg-muted/50">
        <div ref={attachPanelSlot} inert className="absolute inset-0" />

        {status.state === "connecting" && (
          <Empty className="absolute inset-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Spinner />
              </EmptyMedia>
              <EmptyTitle>Connecting to desktop…</EmptyTitle>
            </EmptyHeader>
          </Empty>
        )}

        {status.state === "error" && (
          <Empty className="absolute inset-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MonitorIcon />
              </EmptyMedia>
              <EmptyTitle>Desktop unavailable</EmptyTitle>
              <EmptyDescription>{status.message}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button type="button" variant="outline" onClick={reconnect}>
                Reconnect
              </Button>
            </EmptyContent>
          </Empty>
        )}

        {status.state === "connected" && (
          <DialogTrigger
            aria-label="Open desktop in fullscreen"
            className="group absolute inset-0 flex cursor-zoom-in items-center justify-center outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
          >
            <span className="flex items-center gap-2 rounded-lg bg-popover px-3 py-2 text-sm font-medium text-popover-foreground opacity-0 ring-1 ring-foreground/10 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              <Maximize2Icon className="size-4" />
              Open fullscreen
            </span>
          </DialogTrigger>
        )}
      </div>

      <DialogContent
        showCloseButton={false}
        initialFocus={() => screenRef.current?.querySelector("canvas") ?? true}
        // noVNC measures the transformed size, so skip the zoom animation.
        className="inset-0 top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none p-0 sm:max-w-none data-open:zoom-in-100 data-closed:zoom-out-100"
        // Keep app hotkeys such as search from opening behind the dialog.
        onKeyDown={(event) => event.stopPropagation()}
      >
        <DialogHeader className="h-12 shrink-0 flex-row items-center justify-between border-b px-4">
          <DialogTitle>Desktop</DialogTitle>
          <DialogClose
            render={<Button type="button" variant="ghost" size="icon-sm" />}
            aria-label="Close fullscreen"
          >
            <XIcon />
          </DialogClose>
        </DialogHeader>
        <div
          ref={attachDialogSlot}
          className="min-h-0 flex-1 overflow-hidden bg-muted/50"
          onPointerDown={() => rfbRef.current?.focus({ preventScroll: true })}
        />
      </DialogContent>
    </Dialog>
  )
}

import { setTimeout as sleep } from "node:timers/promises"

import { Daytona } from "@daytona/sdk"
import { NotFoundError } from "@daytona/sdk/v2"

// Reads DAYTONA_API_KEY. Created on first use so builds don't need the key.
let daytona: Daytona | undefined

function client() {
  daytona ??= new Daytona()
  return daytona.v2
}

// Daytona deletes sandboxes on timeout by default. Pausing keeps this one,
// with its files and open windows, until its bot is deleted.
const lifecyclePolicy = {
  timeoutSeconds: 3600,
  onTimeout: "pause",
  idleExpirySeconds: 600,
  onIdleTimeout: "pause",
  // Wakes the sandbox if it pauses in the middle of a turn.
  wakeOnRequest: true,
} as const

export async function createSandbox() {
  const sandbox = await client().create({ persistent: true, lifecyclePolicy })
  return sandbox.id
}

// Returns a running sandbox, waking it if it is paused or stopped.
export async function connectSandbox(sandboxId: string) {
  const sandbox = await client().get(sandboxId)
  const wake = { timeoutSeconds: 90, queueTimeoutSeconds: 60 }

  if (sandbox.startPending) {
    await sandbox.wait({ until: "started", timeoutSeconds: 90 })
  } else if (sandbox.state === "pausing" || sandbox.state === "stopping") {
    await sandbox.wait({ until: ["paused", "stopped", "started"] })
  }

  if (sandbox.state === "paused") await sandbox.resume(wake)
  else if (sandbox.state === "stopped") await sandbox.start(wake)
  else if (sandbox.state !== "started") {
    await sandbox.wait({ until: "started", timeoutSeconds: 90 })
  }

  // Restarts the lifetime countdown and updates older sandboxes' policy.
  await sandbox.updateLifecyclePolicy(lifecyclePolicy)
  return sandbox
}

// The SDK doesn't expose the toolbox host or VNC signing, so those use REST.
// DAYTONA_API_URL belongs to v0; v2 reads DAYTONA_V2_API_URL.
async function daytonaApi<T>(path: string, body?: object): Promise<T> {
  const base =
    process.env.DAYTONA_V2_API_URL?.trim().replace(/\/+$/, "") ||
    "https://api.daytona.com"
  const response = await fetch(`${base}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${process.env.DAYTONA_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: body && JSON.stringify(body),
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(`Daytona API request failed (${response.status}).`)
  }
  return response.json()
}

// Starts the sandbox desktop if needed and returns a signed WebSocket URL
// that a browser VNC client can open. The signature only grants desktop
// access to this sandbox and expires after 30 seconds; an open connection
// outlives it.
export async function createDesktopUrl(sandboxId: string) {
  const sandbox = await connectSandbox(sandboxId)
  const computer = sandbox.computerUse
  const path = `/sandboxes/${encodeURIComponent(sandbox.id)}`

  const [{ toolbox_proxy_url }] = await Promise.all([
    daytonaApi<{ toolbox_proxy_url?: string | null }>(path),
    sandbox.resetIdleTimer(),
    (async () => {
      let { desktop } = await computer.status()
      if (desktop === "failed") await computer.restart()
      else if (desktop === "not_started") await computer.start()
      else if (desktop === "ready") return

      for (let i = 0; i < 30; i++) {
        desktop = (await computer.status()).desktop
        if (desktop !== "starting") break
        await sleep(1000)
      }
      if (desktop !== "ready") throw new Error("The desktop couldn't start.")
    })(),
  ])
  if (!toolbox_proxy_url) throw new Error("The sandbox has no toolbox URL.")

  const { signature, expires } = await daytonaApi<{
    signature: string
    expires: number
  }>(`${path}/access/sign`, { operation: "desktop" })

  const url = new URL(
    `wss://${new URL(toolbox_proxy_url).host}/vnc/${encodeURIComponent(sandbox.id)}`
  )
  url.searchParams.set("signature", signature)
  url.searchParams.set("expires", String(expires))
  return url.toString()
}

export async function deleteSandbox(sandboxId: string) {
  try {
    await client().delete(sandboxId)
  } catch (error) {
    // Already gone, for example after an earlier delete that half finished.
    if (!(error instanceof NotFoundError)) throw error
  }
}

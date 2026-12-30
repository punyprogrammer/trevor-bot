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

export async function deleteSandbox(sandboxId: string) {
  try {
    await client().delete(sandboxId)
  } catch (error) {
    // Already gone, for example after an earlier delete that half finished.
    if (!(error instanceof NotFoundError)) throw error
  }
}

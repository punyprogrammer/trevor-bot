import { Daytona } from "@daytona/sdk"
import { DISABLED, NotFoundError } from "@daytona/sdk/v2"

// Reads DAYTONA_API_KEY. Created on first use so builds don't need the key.
let daytona: Daytona | undefined

function client() {
  daytona ??= new Daytona()
  return daytona.v2
}

export async function createSandbox() {
  const sandbox = await client().create({
    // Daytona deletes sandboxes on timeout by default. Stopping keeps this
    // one until its bot is deleted.
    persistent: true,
    lifecyclePolicy: { onTimeout: "stop", idleExpirySeconds: DISABLED },
  })
  return sandbox.id
}

export async function deleteSandbox(sandboxId: string) {
  try {
    await client().delete(sandboxId)
  } catch (error) {
    // Already gone, for example after an earlier delete that half finished.
    if (!(error instanceof NotFoundError)) throw error
  }
}

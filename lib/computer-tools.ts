import { randomUUID } from "node:crypto"
import path from "node:path"
import { setTimeout as sleep } from "node:timers/promises"

import { DaytonaError, type Sandbox } from "@daytona/sdk/v2"
import { tool, type ModelMessage } from "ai"
import { z } from "zod"

import { connectSandbox } from "@/lib/sandbox"

const HOME = "/root"
const MAX_OUTPUT = 20_000
const MAX_ENTRIES = 200
const MAX_FILE_BYTES = 2_000_000
// Trigger.dev caps each streamed tool result at about 1 MiB.
const MAX_SHARED_IMAGE = 400_000
const KEPT_SCREENSHOTS = 3

const APPS_DIR = "/opt/rlp/addons/computeruse/bin"
const apps = {
  browser: "rlp-browser",
  terminal: "xfce4-terminal",
  files: "thunar",
} as const
const desktopEnv = {
  DISPLAY: ":99",
  DBUS_SESSION_BUS_ADDRESS: "unix:path=/tmp/rlp-daemon/computeruse/dbus.sock",
}

// A failure whose message is safe to show in the chat.
export class ToolError extends Error {}

function toToolError(error: unknown) {
  if (error instanceof ToolError) return error
  const status = error instanceof DaytonaError ? error.statusCode : undefined
  // Client errors describe the request, such as a missing file.
  if (
    error instanceof DaytonaError &&
    status &&
    status >= 400 &&
    status < 500 &&
    status !== 401 &&
    status !== 403
  ) {
    return new ToolError(error.message.slice(0, 500))
  }
  console.error("Sandbox tool error:", error)
  return new ToolError("The sandbox couldn't complete this action.")
}

function resolvePath(input: string) {
  const expanded = input.replace(/^~(?=\/|$)/, HOME)
  return path.posix.resolve(HOME, expanded)
}

function truncate(text: string) {
  if (text.length <= MAX_OUTPUT) return text
  const half = MAX_OUTPUT / 2
  return `${text.slice(0, half)}\n\n[... ${text.length - MAX_OUTPUT} characters omitted ...]\n\n${text.slice(-half)}`
}

const pathInput = z
  .string()
  .min(1)
  .describe(`File path. Relative paths start from ${HOME}.`)
const x = z.number().describe("Pixels from the left edge of the screenshot.")
const y = z.number().describe("Pixels from the top edge of the screenshot.")
const button = z.enum(["left", "right", "middle"]).optional()
const point = (px: number, py: number) => ({
  x: Math.round(px),
  y: Math.round(py),
})

type ScreenInfo = {
  width: number
  height: number
  windows: {
    title: string
    x: number
    y: number
    width: number
    height: number
    active: boolean
  }[]
}

const SCREENSHOT_LABEL = "[Screenshot from the sandbox]"
const LAST_SCREENSHOT = "/var/tmp/.agent-last-screenshot.json"

type SavedScreenshot = { toolCallId: string; image: string }
const savedScreenshots = new Map<string, SavedScreenshot>()

function screenshotMessage(image: string): ModelMessage {
  return {
    role: "user",
    content: [
      {
        type: "text",
        text: `${SCREENSHOT_LABEL} This is the result of your screenshot tool call, not a new message from the user. Continue the task.`,
      },
      { type: "file", mediaType: "image/jpeg", data: image },
    ],
  }
}

function isScreenshotMessage(message: ModelMessage) {
  if (message.role !== "user" || typeof message.content === "string") {
    return false
  }
  const [first, second] = message.content
  return (
    first?.type === "text" &&
    first.text.startsWith(SCREENSHOT_LABEL) &&
    second?.type === "file"
  )
}

// Builds the tools for one turn. The sandbox is only woken on first use.
export function createComputerTools(sandboxId: string | null) {
  let connection: Promise<Sandbox> | undefined
  let desktopReady: ReturnType<typeof startDesktop> | undefined
  let lastActionAt = 0
  const screenshots = new Map<string, string>()

  function getSandbox() {
    if (!sandboxId) throw new ToolError("This bot has no sandbox.")
    connection ??= connectSandbox(sandboxId).catch((error) => {
      connection = undefined
      throw error
    })
    return connection
  }

  async function startDesktop() {
    const sandbox = await getSandbox()
    const computer = sandbox.computerUse
    let status = await computer.status()
    if (status.desktop === "failed") await computer.restart()
    else if (status.desktop === "not_started") await computer.start()

    for (let i = 0; i < 30; i++) {
      status = await computer.status()
      if (status.desktop !== "starting") break
      await sleep(1000)
    }
    if (status.desktop !== "ready") {
      throw new ToolError("The desktop couldn't start.")
    }
    const { displays } = await computer.display.info()
    return {
      sandbox,
      width: displays[0]?.width ?? 1280,
      height: displays[0]?.height ?? 720,
    }
  }

  function getDesktop() {
    desktopReady ??= startDesktop().catch((error) => {
      desktopReady = undefined
      throw error
    })
    return desktopReady
  }

  function guard<I, O>(
    execute: (
      input: I,
      options: { toolCallId: string; abortSignal?: AbortSignal }
    ) => Promise<O>
  ) {
    return async (
      input: I,
      options: { toolCallId: string; abortSignal?: AbortSignal }
    ) => {
      try {
        return await execute(input, options)
      } catch (error) {
        if (options.abortSignal?.aborted) throw new ToolError("Stopped.")
        // Reconnect on the next call in case the sandbox or desktop went away.
        if (
          error instanceof DaytonaError &&
          error.statusCode !== 400 &&
          error.code !== "FILE_NOT_FOUND"
        ) {
          connection = undefined
          desktopReady = undefined
        }
        throw toToolError(error)
      }
    }
  }

  async function act(
    action: (computer: Sandbox["computerUse"]) => Promise<unknown>,
    result: string
  ) {
    const { sandbox } = await getDesktop()
    await action(sandbox.computerUse)
    lastActionAt = Date.now()
    return result
  }

  async function capture(toolCallId: string, shared: boolean) {
    const { sandbox, width, height } = await getDesktop()
    // Give the interface a moment to redraw after input.
    const wait = lastActionAt + 700 - Date.now()
    if (wait > 0) await sleep(wait)

    const { screen, display } = sandbox.computerUse
    const [shot, { windows }] = await Promise.all([
      screen.screenshot({ format: "jpeg", quality: 70 }),
      display.windows(),
    ])
    screenshots.set(toolCallId, shot.screenshot)
    const saved = { toolCallId, image: shot.screenshot }
    if (sandboxId) savedScreenshots.set(sandboxId, saved)
    await sandbox.fs
      .writeText(LAST_SCREENSHOT, JSON.stringify(saved))
      .catch(console.error)

    let image = shot.screenshot
    if (shared && image.length > MAX_SHARED_IMAGE) {
      image = (await screen.screenshot({ format: "jpeg", quality: 30 }))
        .screenshot
      if (image.length > MAX_SHARED_IMAGE) {
        image = (
          await screen.screenshot({ format: "jpeg", quality: 40, scale: 0.6 })
        ).screenshot
      }
    }

    const info: ScreenInfo = {
      width,
      height,
      windows: windows
        .filter((w) => w.title !== "Desktop" && w.title !== "xfce4-panel")
        .map((w) => ({
          title: w.title,
          x: w.x,
          y: w.y,
          width: w.width,
          height: w.height,
          active: w.isActive,
        })),
    }
    return { info, image }
  }

  const captureScreen = guard((shared: boolean, { toolCallId }) =>
    capture(toolCallId, shared)
  )

  // Images travel separately in attachScreenshots, so this stays small.
  function screenToModel({
    toolCallId,
    output,
  }: {
    toolCallId: string
    output: ScreenInfo
  }) {
    const { width, height, windows } = output
    const note = screenshots.has(toolCallId)
      ? "The screenshot image follows."
      : "Screenshot from an earlier turn. You examined the full image then, and your reply was based on it. Take a new screenshot if you need to look again."
    return {
      type: "json" as const,
      value: { width, height, windows, note },
    }
  }

  const tools = {
    bash: tool({
      description:
        "Run a bash command in the sandbox and return its output. Each call is a new non-interactive shell, so cd and exported variables don't carry over. Start servers and other long-running processes in the background with `nohup <command> > /tmp/out.log 2>&1 &`.",
      inputSchema: z.object({
        command: z.string().min(1),
        cwd: z
          .string()
          .optional()
          .describe(`Working directory. Defaults to ${HOME}.`),
        timeoutSeconds: z
          .number()
          .min(1)
          .max(300)
          .optional()
          .describe("Seconds before the command is killed. Defaults to 60."),
      }),
      execute: guard(
        async (
          input: { command: string; cwd?: string; timeoutSeconds?: number },
          { abortSignal }
        ) => {
          const sandbox = await getSandbox()
          const timeout = Math.ceil(input.timeoutSeconds ?? 60)
          const tag = `tool-${randomUUID()}`
          const kill = async () => {
            try {
              const { items } = await sandbox.process.list({
                tag,
                state: "running",
              })
              await Promise.all(
                items.map((item) =>
                  sandbox.process
                    .connect(item.id)
                    .kill({ escalateAfterSeconds: 2 })
                )
              )
            } catch (error) {
              console.error("Couldn't stop sandbox command:", error)
            }
          }
          abortSignal?.addEventListener("abort", kill, { once: true })
          try {
            const result = await sandbox.process.run(input.command, {
              shell: "bash",
              cwd: resolvePath(input.cwd ?? HOME),
              env: { DISPLAY: desktopEnv.DISPLAY },
              tag,
              executionTimeoutSeconds: timeout,
              timeoutSeconds: timeout + 15,
              signal: abortSignal,
            })
            return {
              exitCode: result.exitCode ?? null,
              timedOut: result.reason === "timed_out",
              output: truncate(result.output),
            }
          } finally {
            abortSignal?.removeEventListener("abort", kill)
          }
        }
      ),
    }),

    readFile: tool({
      description: "Read a text file in the sandbox.",
      inputSchema: z.object({ path: pathInput }),
      execute: guard(async (input: { path: string }) => {
        const sandbox = await getSandbox()
        const file = resolvePath(input.path)
        const stat = await sandbox.fs.stat(file)
        if (stat.isDir) throw new ToolError(`${file} is a directory.`)
        if (stat.size > MAX_FILE_BYTES) {
          throw new ToolError(
            `${file} is too large to read at once. Use bash with head or tail.`
          )
        }
        const bytes = await sandbox.fs.readBytes(file, {
          maxResponseBytes: MAX_FILE_BYTES,
        })
        if (bytes.includes(0)) throw new ToolError(`${file} is a binary file.`)
        return {
          path: file,
          content: truncate(Buffer.from(bytes).toString("utf8")),
        }
      }),
    }),

    writeFile: tool({
      description:
        "Create or overwrite a text file in the sandbox. Missing parent directories are created.",
      inputSchema: z.object({ path: pathInput, content: z.string() }),
      execute: guard(async (input: { path: string; content: string }) => {
        const sandbox = await getSandbox()
        const file = resolvePath(input.path)
        await sandbox.fs.writeText(file, input.content)
        return { path: file, bytes: Buffer.byteLength(input.content) }
      }),
    }),

    listFiles: tool({
      description: "List the files and directories in a sandbox directory.",
      inputSchema: z.object({
        path: z
          .string()
          .optional()
          .describe(`Directory to list. Defaults to ${HOME}.`),
      }),
      execute: guard(async (input: { path?: string }) => {
        const sandbox = await getSandbox()
        const dir = resolvePath(input.path || HOME)
        const { items } = await sandbox.fs.list(dir)
        const sorted = [...items].sort(
          (a, b) =>
            Number(b.isDir) - Number(a.isDir) || a.name.localeCompare(b.name)
        )
        return {
          path: dir,
          total: sorted.length,
          entries: sorted.slice(0, MAX_ENTRIES).map((item) => ({
            name: item.name,
            type: item.isDir ? ("directory" as const) : ("file" as const),
            size: item.size,
          })),
        }
      }),
    }),

    mouseClick: tool({
      description:
        "Click at a point on the desktop. Set clicks to 2 for a double click.",
      inputSchema: z.object({
        x,
        y,
        button,
        clicks: z.number().int().min(1).max(3).optional(),
      }),
      execute: guard(
        (input: {
          x: number
          y: number
          button?: "left" | "right" | "middle"
          clicks?: number
        }) =>
          act(
            (c) =>
              c.mouse.click({
                ...point(input.x, input.y),
                button: input.button ?? "left",
                clicks: input.clicks ?? 1,
              }),
            "Clicked."
          )
      ),
    }),

    mouseMove: tool({
      description: "Move the mouse pointer to a point, for example to hover.",
      inputSchema: z.object({ x, y }),
      execute: guard((input: { x: number; y: number }) =>
        act((c) => c.mouse.move(point(input.x, input.y)), "Moved.")
      ),
    }),

    mouseDrag: tool({
      description: "Drag with the left mouse button from one point to another.",
      inputSchema: z.object({ startX: x, startY: y, endX: x, endY: y }),
      execute: guard(
        (input: {
          startX: number
          startY: number
          endX: number
          endY: number
        }) =>
          act(
            (c) =>
              c.mouse.drag({
                startX: Math.round(input.startX),
                startY: Math.round(input.startY),
                endX: Math.round(input.endX),
                endY: Math.round(input.endY),
              }),
            "Dragged."
          )
      ),
    }),

    mouseScroll: tool({
      description: "Scroll with the mouse wheel at a point on the desktop.",
      inputSchema: z.object({
        x,
        y,
        direction: z.enum(["up", "down", "left", "right"]),
        amount: z
          .number()
          .int()
          .min(1)
          .max(50)
          .optional()
          .describe("Number of wheel ticks. Defaults to 5."),
      }),
      execute: guard(
        (input: {
          x: number
          y: number
          direction: "up" | "down" | "left" | "right"
          amount?: number
        }) =>
          act(
            (c) =>
              c.mouse.scroll({
                ...point(input.x, input.y),
                direction: input.direction,
                amount: input.amount ?? 5,
              }),
            "Scrolled."
          )
      ),
    }),

    keyboardType: tool({
      description:
        "Type text into the focused field. Click the field first if it isn't focused.",
      inputSchema: z.object({ text: z.string().min(1).max(4000) }),
      execute: guard((input: { text: string }) =>
        act((c) => c.keyboard.type({ text: input.text }), "Typed.")
      ),
    }),

    keyboardPress: tool({
      description:
        "Press a key or a shortcut. Examples: enter, tab, escape, backspace, delete, space, up, down, left, right, home, end, pageup, pagedown, f5, ctrl+l, ctrl+shift+t, alt+f4.",
      inputSchema: z.object({
        keys: z.string().min(1).describe("A key, or keys joined with +."),
      }),
      execute: guard((input: { keys: string }) => {
        const keys = input.keys
          .trim()
          .split("+")
          .map((key) => key.trim())
          .map((key) => key.replace(/^arrow/i, ""))
          .join("+")
        return act((c) => c.keyboard.hotkey({ keys }), "Pressed.")
      }),
    }),

    openApp: tool({
      description:
        "Open a desktop app directly: the Firefox browser, a terminal, or the file manager.",
      inputSchema: z.object({
        app: z.enum(["browser", "terminal", "files"]),
        target: z
          .string()
          .optional()
          .describe(
            "An http(s) URL for the browser, or a directory for the file manager."
          ),
      }),
      execute: guard(
        async (
          input: { app: keyof typeof apps; target?: string },
          { abortSignal }
        ) => {
          const args: string[] = []
          if (input.target && input.app === "browser") {
            const url = URL.parse(input.target)
            if (!url || !["http:", "https:"].includes(url.protocol)) {
              throw new ToolError(
                "The URL must start with http:// or https://."
              )
            }
            args.push(url.href)
          } else if (input.target && input.app === "files") {
            args.push(resolvePath(input.target))
          }

          const { sandbox } = await getDesktop()
          const before = await sandbox.computerUse.display.windows()
          const known = new Map(before.windows.map((w) => [w.id, w.title]))
          await sandbox.process.run(
            {
              argv: [
                "setsid",
                "-f",
                "bash",
                "-c",
                'exec "$@" >/dev/null 2>&1 </dev/null',
                "_",
                `${APPS_DIR}/${apps[input.app]}`,
                ...args,
              ],
            },
            { cwd: HOME, env: desktopEnv, timeoutSeconds: 10 }
          )

          // Wait for a new window or tab, then a little longer for it to load.
          const reused =
            input.app === "browser" &&
            before.windows.some((w) => w.title.includes("Firefox"))
          for (let i = 0; i < (reused ? 6 : 20); i++) {
            await sleep(500, undefined, { signal: abortSignal })
            const { windows } = await sandbox.computerUse.display.windows()
            if (windows.some((w) => known.get(w.id) !== w.title)) break
          }
          await sleep(input.app === "browser" ? 2500 : 500, undefined, {
            signal: abortSignal,
          })
          lastActionAt = Date.now()
          return `Opened ${input.app}.`
        }
      ),
    }),

    wait: tool({
      description: "Wait for something on the desktop to finish loading.",
      inputSchema: z.object({ seconds: z.number().min(0.5).max(30) }),
      execute: guard(async (input: { seconds: number }, { abortSignal }) => {
        await sleep(input.seconds * 1000, undefined, { signal: abortSignal })
        return `Waited ${input.seconds}s.`
      }),
    }),

    viewScreen: tool({
      description:
        "Look at the desktop privately while you work on a task, for example before clicking or to check the result of an action. The user never sees this screenshot. If the user asked what is on the screen, use showScreen instead.",
      inputSchema: z.object({}),
      execute: async (_, options) => (await captureScreen(false, options)).info,
      toModelOutput: (result) => screenToModel(result),
    }),

    showScreen: tool({
      description:
        "Answer the user's question about what is on the screen. Always use this tool, not viewScreen, when the user asks what's on the screen, what you see, or to be shown the screen. It displays the screenshot in the chat and you see it too. Don't use it for your own navigation.",
      inputSchema: z.object({}),
      execute: async (_, options) => {
        const { info, image } = await captureScreen(true, options)
        return { ...info, image }
      },
      toModelOutput: (result) => screenToModel(result),
    }),
  }

  // The model gateway doesn't reliably carry images inside tool results, so
  // new screenshots follow them as a user message that only the model sees.
  function attachScreenshots(messages: ModelMessage[]) {
    const last = messages.at(-1)
    if (last?.role !== "tool") return undefined

    const fresh = last.content.flatMap((part) => {
      const image =
        part.type === "tool-result" ? screenshots.get(part.toolCallId) : null
      return image ? [image] : []
    })
    const image = fresh.at(-1)
    if (!image) return undefined

    let seen = 0
    const kept = messages
      .toReversed()
      .map((message): ModelMessage => {
        if (!isScreenshotMessage(message)) return message
        seen++
        return seen < KEPT_SCREENSHOTS
          ? message
          : {
              role: "user",
              content: `${SCREENSHOT_LABEL} An earlier screenshot was removed to save space.`,
            }
      })
      .reverse()

    return [...kept, screenshotMessage(image)]
  }

  // Without the image, some models disown what they said about the screen in
  // the previous turn. Put that turn's last screenshot back where it was.
  async function restoreLastScreenshot(messages: ModelMessage[]) {
    if (!sandboxId) return messages
    const start = messages.findLastIndex(
      (message, i) => message.role === "user" && i < messages.length - 1
    )
    for (let i = messages.length - 1; i > start; i--) {
      const message = messages[i]
      if (message.role !== "tool") continue
      const part = message.content.findLast(
        (p) =>
          p.type === "tool-result" &&
          (p.toolName === "viewScreen" || p.toolName === "showScreen") &&
          p.output.type === "json"
      )
      if (part?.type !== "tool-result") continue

      try {
        let saved = savedScreenshots.get(sandboxId)
        if (saved?.toolCallId !== part.toolCallId) {
          const sandbox = await getSandbox()
          saved = JSON.parse(await sandbox.fs.readText(LAST_SCREENSHOT))
        }
        if (saved?.toolCallId !== part.toolCallId) return messages
        savedScreenshots.set(sandboxId, saved)
        return messages.toSpliced(i + 1, 0, screenshotMessage(saved.image))
      } catch (error) {
        console.error("Couldn't restore the last screenshot:", error)
        return messages
      }
    }
    return messages
  }

  return { tools, attachScreenshots, restoreLastScreenshot }
}

export type ComputerTools = ReturnType<typeof createComputerTools>["tools"]

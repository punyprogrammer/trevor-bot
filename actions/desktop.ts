"use server"

import { auth } from "@clerk/nextjs/server"

import { getBot } from "@/db/queries"
import { createDesktopUrl } from "@/lib/sandbox"

export async function connectDesktop(
  botId: string
): Promise<{ url: string } | { error: string }> {
  const { userId } = await auth.protect()

  const bot =
    typeof botId === "string" && botId ? await getBot(userId, botId) : null
  if (!bot) return { error: "Bot not found." }
  if (!bot.sandboxId) return { error: "This bot has no sandbox." }

  try {
    return { url: await createDesktopUrl(bot.sandboxId) }
  } catch (error) {
    console.error("Desktop connection error:", error)
    return { error: "Couldn't connect to the desktop." }
  }
}

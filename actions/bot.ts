"use server"

import { auth } from "@clerk/nextjs/server"
import { revalidatePath } from "next/cache"

import {
  createBotWithChat,
  deleteBot as deleteBotRecord,
  getBot,
  updateBot as updateBotRecord,
} from "@/db/queries"
import { createBotSchema, type CreateBotInput } from "@/db/schema"
import { createSandbox, deleteSandbox } from "@/lib/sandbox"

export async function createBot(input: CreateBotInput) {
  const { userId } = await auth.protect()

  const parsed = createBotSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid bot details." }
  }

  const { instructions, ...values } = parsed.data
  const sandboxId = await createSandbox()
  const { bot, chat } = await createBotWithChat({
    ...values,
    instructions: instructions || null,
    userId,
    sandboxId,
  }).catch(async (error) => {
    await deleteSandbox(sandboxId).catch(console.error)
    throw error
  })

  revalidatePath("/")

  return { bot, chat }
}

export async function updateBot(botId: string, input: CreateBotInput) {
  const { userId } = await auth.protect()

  if (typeof botId !== "string" || botId.length === 0) {
    return { error: "Bot not found." }
  }

  const parsed = createBotSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid bot details." }
  }

  const { instructions, ...values } = parsed.data
  const bot = await updateBotRecord(userId, botId, {
    ...values,
    instructions: instructions || null,
  })

  if (!bot) {
    return { error: "Bot not found." }
  }

  revalidatePath("/(dashboard)", "layout")

  return { bot }
}

export async function deleteBot(botId: string) {
  const { userId } = await auth.protect()

  if (typeof botId !== "string" || botId.length === 0) {
    return { error: "Bot not found." }
  }

  // Delete the sandbox first so a failure keeps the bot and can be retried.
  const existing = await getBot(userId, botId)
  if (existing?.sandboxId) {
    await deleteSandbox(existing.sandboxId)
  }

  const bot = await deleteBotRecord(userId, botId)
  if (!bot) {
    return { error: "Bot not found." }
  }

  revalidatePath("/(dashboard)", "layout")

  return { bot }
}

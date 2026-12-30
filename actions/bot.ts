"use server"

import { auth } from "@clerk/nextjs/server"
import { revalidatePath } from "next/cache"

import { createBotWithChat } from "@/db/queries"
import { createBotSchema, type CreateBotInput } from "@/db/schema"

export async function createBot(input: CreateBotInput) {
  const { userId } = await auth.protect()

  const parsed = createBotSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid bot details." }
  }

  const { instructions, ...values } = parsed.data
  const { bot, chat } = await createBotWithChat({
    ...values,
    instructions: instructions || null,
    userId,
  })

  revalidatePath("/")

  return { bot, chat }
}

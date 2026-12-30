import { neon } from "@neon/ai-sdk-provider"
import { chat, defaultStorage } from "@trigger.dev/sdk/ai"
import { pruneMessages } from "ai"
import { z } from "zod"

import { getChatBot } from "@/db/queries"
import { defaultModel, models } from "@/lib/models"

export const chatAgent = chat.agent({
  id: "chat",
  // Saves each conversation's messages under its chat ID.
  storage: defaultStorage,
  clientDataSchema: z.object({
    model: z.enum(models.map((m) => m.id)).default(defaultModel.id),
  }),
  uiMessageStreamOptions: {
    sendReasoning: false,
    onError: (error) => {
      console.error("Chat stream error:", error)
      return "Something went wrong. Please try again."
    },
  },
  onValidateMessages: ({ messages }) =>
    messages
      .filter((m) => m.role === "user")
      .map((m) => ({
        id: m.id,
        role: m.role,
        parts: (m.parts ?? []).flatMap((part) =>
          part.type === "text" && part.text
            ? [{ type: "text" as const, text: part.text }]
            : []
        ),
      }))
      .filter((m) => m.parts.length > 0),
  run: async ({ chatId, clientData, messages, signal, streamText }) => {
    const bot = await getChatBot(chatId)
    if (!bot) {
      throw new Error("Chat not found.")
    }

    return streamText({
      model: neon(clientData?.model ?? defaultModel.id),
      instructions: [
        `You are ${bot.name}. Your job: ${bot.job}.`,
        bot.instructions,
      ]
        .filter(Boolean)
        .join("\n\n"),
      // Drop reasoning so history stays valid after switching providers.
      messages: pruneMessages({
        messages,
        reasoning: "all",
        emptyMessages: "remove",
      }),
      abortSignal: signal,
    })
  },
})

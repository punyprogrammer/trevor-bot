import { neon } from "@neon/ai-sdk-provider"
import {
  chat,
  defaultStorage,
  type InferChatUIMessageFromTools,
} from "@trigger.dev/sdk/ai"
import { isStepCount, pruneMessages, type ModelMessage } from "ai"
import { z } from "zod"

import { getChatBot } from "@/db/queries"
import { buildAgentInstructions } from "@/lib/agent-instructions"
import { createComputerTools, type ComputerTools } from "@/lib/computer-tools"
import { defaultModel, models } from "@/lib/models"

export type ChatMessage = InferChatUIMessageFromTools<ComputerTools>

const MAX_STEPS = 50

// A stopped turn can leave its request unanswered in the history. Mark it so
// the model doesn't pick the cancelled work back up on the next turn.
function markInterruptedTurns(messages: ModelMessage[]) {
  return messages.flatMap((message, i): ModelMessage[] => {
    const unfinished =
      (message.role === "user" || message.role === "tool") &&
      messages[i + 1]?.role === "user"
    if (!unfinished) return [message]
    return [
      message,
      {
        role: "assistant",
        content:
          "[This turn was stopped or interrupted before it finished. I won't resume it unless asked.]",
      },
    ]
  })
}

export const chatAgent = chat.agent({
  id: "chat",
  // Saves each conversation's messages under its chat ID.
  storage: defaultStorage,
  // Only used to convert earlier turns. Each run builds its own live tools.
  tools: createComputerTools(null).tools,
  clientDataSchema: z.object({
    model: z.enum(models.map((m) => m.id)).default(defaultModel.id),
  }),
  uiMessageStreamOptions: {
    sendReasoning: false,
    // The tools already throw messages that are safe to show.
    redactToolErrors: false,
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

    const { tools, attachScreenshots, restoreLastScreenshot } =
      createComputerTools(bot.sandboxId)

    return streamText({
      model: neon(clientData?.model ?? defaultModel.id),
      instructions: buildAgentInstructions(bot),
      tools: bot.sandboxId ? tools : {},
      stopWhen: isStepCount(MAX_STEPS),
      // Mouse and keyboard actions must happen in order.
      toolCallConcurrency: 1,
      prepareStep: ({ messages, stepNumber }) => {
        const withScreenshot = attachScreenshots(messages)
        return {
          ...(withScreenshot && { messages: withScreenshot }),
          // Keep the last step for a closing reply.
          ...(stepNumber === MAX_STEPS - 1 && { toolChoice: "none" as const }),
        }
      },
      // Drop reasoning so history stays valid after switching providers.
      messages: await restoreLastScreenshot(
        markInterruptedTurns(
          pruneMessages({
            messages,
            reasoning: "all",
            emptyMessages: "remove",
          })
        )
      ),
      abortSignal: signal,
    })
  },
})

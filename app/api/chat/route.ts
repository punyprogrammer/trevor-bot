import { auth } from "@clerk/nextjs/server"
import { neon } from "@neon/ai-sdk-provider"
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai"

import { getChat } from "@/chats/queries"
import { models } from "@/lib/models"

export async function POST(req: Request) {
  await auth.protect()

  const { id, messages, model } = (await req.json().catch(() => ({}))) as {
    id?: string
    messages?: UIMessage[]
    model?: string
  }

  const selected = models.find((m) => m.id === model)
  if (!selected || typeof id !== "string" || !Array.isArray(messages)) {
    return new Response("Invalid chat request.", { status: 400 })
  }

  const chat = await getChat(id)
  const bot = chat?.members[0]?.bot
  if (!bot) {
    return new Response("Chat not found.", { status: 404 })
  }

  // Keep only text so history stays valid after switching providers.
  const history = messages
    .filter((m) => m?.role === "user" || m?.role === "assistant")
    .map((m) => ({
      role: m.role,
      parts: (m.parts ?? []).flatMap((part) =>
        part.type === "text" && part.text
          ? [{ type: "text" as const, text: part.text }]
          : []
      ),
    }))
    .filter((m) => m.parts.length > 0)

  const result = streamText({
    model: neon(selected.id),
    instructions: [
      `You are ${bot.name}. Your job: ${bot.job}.`,
      bot.instructions,
    ]
      .filter(Boolean)
      .join("\n\n"),
    messages: await convertToModelMessages(history),
    abortSignal: req.signal,
  })

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream, sendReasoning: false }),
  })
}

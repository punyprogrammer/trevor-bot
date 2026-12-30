"use server"

import { auth } from "@clerk/nextjs/server"
import { auth as triggerAuth } from "@trigger.dev/sdk"
import {
  chat,
  defaultStorage,
  type ChatStartSessionParams,
} from "@trigger.dev/sdk/ai"

import { getChat } from "@/chats/queries"
import type { chatAgent } from "@/trigger/chat"

const startSession = chat.createStartSessionAction<typeof chatAgent>("chat")
const readTranscript = chat.createLoadTranscriptAction(defaultStorage)

async function assertChatOwner(chatId: string) {
  await auth.protect()

  const owned = typeof chatId === "string" ? await getChat(chatId) : undefined
  if (!owned?.members[0]?.bot) {
    throw new Error("Chat not found.")
  }
}

function createAccessToken(chatId: string) {
  return triggerAuth.createPublicToken({
    scopes: { read: { sessions: chatId }, write: { sessions: chatId } },
    expirationTime: "1h",
  })
}

export async function startChatSession({
  chatId,
  clientData,
}: ChatStartSessionParams<typeof chatAgent>) {
  await assertChatOwner(chatId)
  return startSession({ chatId, clientData })
}

export async function mintChatAccessToken(chatId: string) {
  await assertChatOwner(chatId)
  return createAccessToken(chatId)
}

export async function loadTranscript({ chatId }: { chatId: string }) {
  await assertChatOwner(chatId)

  const { messages, cursors } = await readTranscript({ chatId })
  // A token lets the transport rejoin a reply that is still streaming.
  const publicAccessToken =
    messages.length > 0 ? await createAccessToken(chatId) : undefined

  return { messages, cursors, publicAccessToken }
}

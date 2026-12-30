import { auth } from "@clerk/nextjs/server"
import { notFound } from "next/navigation"

import { getChat } from "@/chats/queries"
import { Chat } from "@/components/chat"
import { ChatHeader } from "@/components/chat-header"

export default async function Page({
  params,
}: {
  params: Promise<{ chatId: string }>
}) {
  await auth.protect()

  const { chatId } = await params
  const chat = await getChat(chatId)
  const bot = chat?.members[0]?.bot

  if (!chat || !bot) {
    notFound()
  }

  return (
    <div className="flex h-svh flex-col">
      <ChatHeader name={chat.name ?? bot.name} bot={bot} />
      <Chat
        key={chat.id}
        chatId={chat.id}
        name={bot.name}
        avatar={bot.avatar}
      />
    </div>
  )
}

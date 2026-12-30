import { auth } from "@clerk/nextjs/server"
import { notFound } from "next/navigation"

import { getChat } from "@/chats/queries"
import { Chat } from "@/components/chat"
import { ChatHeader } from "@/components/chat-header"
import {
  DesktopPanelContent,
  DesktopPanelProvider,
} from "@/components/desktop-panel"
import { DesktopViewer } from "@/components/desktop-viewer"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"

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
    <DesktopPanelProvider key={chat.id}>
      <div className="h-svh">
        <ResizablePanelGroup orientation="horizontal">
          <ResizablePanel id="chat" minSize="30%">
            <div className="flex h-full flex-col">
              <ChatHeader name={chat.name ?? bot.name} bot={bot} />
              <Chat chatId={chat.id} name={bot.name} avatar={bot.avatar} />
            </div>
          </ResizablePanel>
          <DesktopPanelContent>
            <ResizableHandle withHandle />
            <ResizablePanel id="desktop" defaultSize="50%" minSize="20%">
              <DesktopViewer botId={bot.id} />
            </ResizablePanel>
          </DesktopPanelContent>
        </ResizablePanelGroup>
      </div>
    </DesktopPanelProvider>
  )
}

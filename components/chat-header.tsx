import { MonitorIcon } from "lucide-react"

import { BotDialog } from "@/components/bot-dialog"
import { ChatAvatar } from "@/components/chat-avatar"
import { Button } from "@/components/ui/button"

type ChatHeaderProps = {
  name: string
  bot: {
    id: string
    name: string
    job: string
    avatar: string
    instructions: string | null
  }
}

export function ChatHeader({ name, bot }: ChatHeaderProps) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b px-3">
      <div className="flex min-w-0 items-center">
        <h1 className="sr-only">{name}</h1>
        <BotDialog
          bot={bot}
          trigger={
            <Button
              type="button"
              variant="ghost"
              className="max-w-full min-w-0 gap-2 px-2"
              aria-label={`Edit ${name}`}
            >
              <ChatAvatar seed={bot.avatar} className="size-6 shrink-0" />
              <span className="truncate">{name}</span>
            </Button>
          }
        />
      </div>
      <Button type="button" variant="ghost" size="icon-sm" aria-label="Desktop">
        <MonitorIcon />
      </Button>
    </header>
  )
}

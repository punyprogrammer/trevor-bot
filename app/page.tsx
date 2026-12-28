import { auth } from "@clerk/nextjs/server"
import { PlusIcon } from "lucide-react"
import { nanoid } from "nanoid"

import { AuthControls } from "@/components/auth-controls"
import { BotDialog } from "@/components/bot-dialog"
import { ChatAvatar } from "@/components/chat-avatar"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"

export default async function Page() {
  await auth.protect()

  return (
    <div className="relative flex min-h-svh flex-col">
      <header className="absolute top-6 right-6">
        <AuthControls />
      </header>
      <main className="flex flex-1 flex-col">
        <Empty>
          <EmptyHeader>
            <EmptyMedia>
              <ChatAvatar seed={nanoid()} animated />
            </EmptyMedia>
            <EmptyTitle>Meet your first bot</EmptyTitle>
            <EmptyDescription>
              Every bot gets its own personality, memory, and face. Spin one up
              and start the conversation.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <BotDialog
              trigger={
                <Button variant="secondary">
                  <PlusIcon data-icon="inline-start" />
                  Create a new bot
                </Button>
              }
            />
          </EmptyContent>
        </Empty>
      </main>
    </div>
  )
}

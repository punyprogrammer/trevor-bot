"use client"

import { UserButton } from "@clerk/nextjs"
import { formatDistanceToNowStrict } from "date-fns"
import { PlusIcon, SearchIcon, UsersIcon } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"

import { BotDialog } from "@/components/bot-dialog"
import { ChatAvatar } from "@/components/chat-avatar"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Kbd } from "@/components/ui/kbd"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import type { getChats } from "@/queries/bots"

type AppSidebarProps = {
  chats: Awaited<ReturnType<typeof getChats>>
}

export function AppSidebar({ chats }: AppSidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const { isMobile, state } = useSidebar()
  const [botDialogOpen, setBotDialogOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const iconCollapsed = state === "collapsed" && !isMobile

  function openChat(chatId: string) {
    setSearchOpen(false)
    router.push(`/chats/${chatId}`)
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key?.toLowerCase() !== "k") return
      if (!event.metaKey && !event.ctrlKey) return
      event.preventDefault()
      setSearchOpen((open) => !open)
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex justify-end group-data-[collapsible=icon]:justify-center">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="ghost" size="icon-sm" aria-label="Create" />
              }
            >
              <PlusIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align={iconCollapsed ? "start" : "end"}
              side={iconCollapsed ? "right" : "bottom"}
              className="w-48"
            >
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => setBotDialogOpen(true)}>
                  <PlusIcon />
                  Create new bot
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <UsersIcon />
                  Create group chat
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <Button
          type="button"
          variant="ghost"
          aria-label="Search"
          className="h-9 w-full min-w-0 justify-start rounded-lg border border-input bg-surface px-3 py-1 text-base font-normal text-muted-foreground transition-colors outline-none group-data-[collapsible=icon]:hidden focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 md:text-sm dark:bg-surface"
          onClick={() => setSearchOpen(true)}
        >
          <SearchIcon data-icon="inline-start" />
          Search
          <Kbd className="ml-auto">⌘K</Kbd>
        </Button>
        <SidebarMenu className="hidden group-data-[collapsible=icon]:flex">
          <SidebarMenuItem className="flex justify-center">
            <SidebarMenuButton
              size="lg"
              tooltip="Search"
              aria-label="Search"
              className="rounded-full"
              onClick={() => setSearchOpen(true)}
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-sidebar-accent-foreground">
                <SearchIcon />
              </span>
              <span className="group-data-[collapsible=icon]:hidden">
                Search
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <BotDialog open={botDialogOpen} onOpenChange={setBotDialogOpen} />
        <CommandDialog
          open={searchOpen}
          onOpenChange={setSearchOpen}
          title="Search chats"
          description="Search your chats"
        >
          <Command>
            <CommandInput placeholder="Search" />
            <CommandList>
              <CommandEmpty>No chats found.</CommandEmpty>
              <CommandGroup>
                {chats.map((chat) => {
                  const bot = chat.members[0]?.bot
                  if (!bot) return null

                  return (
                    <CommandItem
                      key={chat.id}
                      value={`${chat.name ?? bot.name} ${chat.id}`}
                      onSelect={() => openChat(chat.id)}
                    >
                      <ChatAvatar
                        seed={bot.avatar}
                        className="size-8 shrink-0"
                      />
                      <span className="truncate">{chat.name ?? bot.name}</span>
                    </CommandItem>
                  )
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </CommandDialog>
      </SidebarHeader>
      <SidebarContent className="group-data-[collapsible=icon]:overflow-auto">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {chats.map((chat) => {
                const bot = chat.members[0]?.bot
                if (!bot) return null
                const name = chat.name ?? bot.name

                return (
                  <SidebarMenuItem key={chat.id}>
                    <SidebarMenuButton
                      size="lg"
                      tooltip={name}
                      isActive={pathname === `/chats/${chat.id}`}
                      render={<Link href={`/chats/${chat.id}`} />}
                    >
                      <ChatAvatar
                        seed={bot.avatar}
                        className="size-8 shrink-0"
                      />
                      <div className="grid min-w-0 flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                        <div className="flex items-baseline gap-2">
                          <span className="flex-1 truncate font-medium">
                            {name}
                          </span>
                          <time
                            dateTime={chat.lastMessageAt.toISOString()}
                            suppressHydrationWarning
                            className="shrink-0 text-xs text-muted-foreground"
                          >
                            {formatDistanceToNowStrict(chat.lastMessageAt)}
                          </time>
                        </div>
                        <span className="truncate text-xs text-muted-foreground">
                          {chat.lastMessagePreview ?? bot.job}
                        </span>
                      </div>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              render={<div />}
              className="p-0 has-focus-visible:ring-2"
            >
              <UserButton
                showName
                fallback={
                  <div className="flex size-full items-center gap-2 px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
                    <Skeleton className="size-4 rounded-full group-data-[collapsible=icon]:size-8" />
                    <Skeleton className="h-4 w-2/3 group-data-[collapsible=icon]:hidden" />
                  </div>
                }
                appearance={{
                  elements: {
                    rootBox: "size-full",
                    userButtonTrigger:
                      "size-full justify-start rounded-md p-2 outline-none focus-visible:shadow-none group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0",
                    userButtonBox:
                      "w-full min-w-0 flex-row-reverse gap-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0",
                    userButtonAvatarBox:
                      "size-4 shrink-0 group-data-[collapsible=icon]:size-8",
                    userButtonOuterIdentifier:
                      "min-w-0 flex-1 truncate p-0 text-left text-sm font-normal text-inherit group-data-[collapsible=icon]:hidden",
                  },
                }}
              />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

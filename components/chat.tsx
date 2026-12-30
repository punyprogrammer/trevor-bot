"use client"

import { useChat } from "@ai-sdk/react"
import {
  useLoadTranscript,
  useTriggerChatTransport,
} from "@trigger.dev/sdk/chat/react"
import { isToolUIPart } from "ai/ui"
import {
  AppWindowIcon,
  ClockIcon,
  EyeIcon,
  FilePenIcon,
  FileTextIcon,
  FolderOpenIcon,
  KeyboardIcon,
  MonitorIcon,
  MouseIcon,
  MousePointer2Icon,
  MousePointerClickIcon,
  MoveIcon,
  TerminalIcon,
  TypeIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react"
import { useState } from "react"

import {
  loadTranscript,
  mintChatAccessToken,
  startChatSession,
} from "@/actions/chat"
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation"
import { Image } from "@/components/ai-elements/image"
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message"
import {
  ModelSelector,
  ModelSelectorContent,
  ModelSelectorEmpty,
  ModelSelectorGroup,
  ModelSelectorInput,
  ModelSelectorItem,
  ModelSelectorList,
  ModelSelectorLogo,
  ModelSelectorName,
  ModelSelectorTrigger,
} from "@/components/ai-elements/model-selector"
import {
  PromptInput,
  PromptInputBody,
  PromptInputButton,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input"
import { Shimmer } from "@/components/ai-elements/shimmer"
import { ChatAvatar } from "@/components/chat-avatar"
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
} from "@/components/ui/code-block"
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace"
import {
  defaultModel,
  modelProviders,
  models,
  type ChatModel,
} from "@/lib/models"
import type { chatAgent, ChatMessage } from "@/trigger/chat"

type ChatProps = {
  chatId: string
  name: string
  avatar: string
}

export function Chat(props: ChatProps) {
  const transport = useTriggerChatTransport<typeof chatAgent>({
    task: "chat",
    accessToken: ({ chatId }) => mintChatAccessToken(chatId),
    startSession: ({ chatId, clientData }) =>
      startChatSession({ chatId, clientData }),
  })
  const { messages, isLoading, error } = useLoadTranscript(
    props.chatId,
    async ({ chatId }) => {
      const transcript = await loadTranscript({ chatId })
      if (transcript.publicAccessToken) {
        transport.setSession(chatId, {
          publicAccessToken: transcript.publicAccessToken,
        })
      }
      return transcript
    },
    { transport }
  )

  if (isLoading || error) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
        {error ? "Couldn't load this chat." : <Spinner />}
      </div>
    )
  }

  return (
    <ChatConversation
      {...props}
      initialMessages={messages as ChatMessage[]}
      transport={transport}
    />
  )
}

function ChatConversation({
  chatId,
  name,
  avatar,
  initialMessages,
  transport,
}: ChatProps & {
  initialMessages: ChatMessage[]
  transport: ReturnType<typeof useTriggerChatTransport<typeof chatAgent>>
}) {
  const [model, setModel] = useState<ChatModel>(defaultModel)
  const [selectorOpen, setSelectorOpen] = useState(false)
  const { messages, sendMessage, status, stop } = useChat<ChatMessage>({
    id: chatId,
    messages: initialMessages,
    transport,
    resume: initialMessages.length > 0,
    onError: (error) =>
      toast.add({
        type: "error",
        title: "Couldn't get a reply",
        description: error.message,
      }),
  })

  const busy = status === "submitted" || status === "streaming"
  const last = messages.at(-1)
  const latest =
    last?.role === "assistant"
      ? last.parts.findLast(
          (part) => isToolUIPart(part) || (part.type === "text" && part.text)
        )
      : undefined
  // Show "Thinking..." before the reply starts and between tool calls.
  const waiting =
    busy && (!latest || (isToolUIPart(latest) && !isPending(latest)))

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
      <Conversation className="min-h-0">
        <ConversationContent className="min-h-full">
          {messages.length === 0 && (
            <ConversationEmptyState
              className="flex-1"
              icon={<ChatAvatar seed={avatar} animated className="size-12" />}
              title={`Chat with ${name}`}
              description="Send a message to start the conversation."
            />
          )}
          {messages.map((message) => {
            const blocks = groupParts(message.parts)
            if (blocks.length === 0) return null

            return (
              <Message key={message.id} from={message.role}>
                <MessageContent
                  className={
                    blocks.some((block) => block.kind !== "text")
                      ? "w-full gap-4"
                      : undefined
                  }
                >
                  {blocks.map((block) => {
                    if (block.kind === "text") {
                      return (
                        <MessageResponse key={block.key}>
                          {block.text}
                        </MessageResponse>
                      )
                    }
                    if (block.kind === "screen") {
                      return <Screenshot key={block.key} image={block.image} />
                    }
                    return (
                      <Trace key={block.key}>
                        {block.parts.map((part) => (
                          <ToolRow
                            key={part.toolCallId}
                            part={part}
                            streaming={busy && message === last}
                          />
                        ))}
                      </Trace>
                    )
                  })}
                </MessageContent>
              </Message>
            )
          })}
          {waiting && <Shimmer className="text-sm">Thinking...</Shimmer>}
        </ConversationContent>
        <ConversationScrollButton aria-label="Scroll to bottom" />
      </Conversation>

      <div className="p-4">
        <PromptInput
          onSubmit={({ text }) => {
            if (!text.trim()) return
            sendMessage({ text }, { metadata: { model: model.id } })
          }}
        >
          <PromptInputBody>
            <PromptInputTextarea
              aria-label="Message"
              placeholder={`Message ${name}`}
              onKeyDown={(e) => {
                if (busy && e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                }
              }}
            />
          </PromptInputBody>
          <PromptInputFooter>
            <PromptInputTools>
              <ModelSelector open={selectorOpen} onOpenChange={setSelectorOpen}>
                <ModelSelectorTrigger
                  render={<PromptInputButton size="sm" />}
                  aria-label={`Model: ${model.name}`}
                >
                  <ModelSelectorLogo provider={model.logo} />
                  <ModelSelectorName>{model.name}</ModelSelectorName>
                </ModelSelectorTrigger>
                <ModelSelectorContent
                  title="Choose a model"
                  showCloseButton={false}
                  className="overflow-hidden"
                >
                  <ModelSelectorInput placeholder="Search models..." />
                  <ModelSelectorList>
                    <ModelSelectorEmpty>No models found.</ModelSelectorEmpty>
                    {modelProviders.map((provider) => (
                      <ModelSelectorGroup key={provider} heading={provider}>
                        {models
                          .filter((m) => m.provider === provider)
                          .map((m) => (
                            <ModelSelectorItem
                              key={m.id}
                              value={`${m.name} ${m.provider}`}
                              data-checked={m.id === model.id}
                              onSelect={() => {
                                setModel(m)
                                setSelectorOpen(false)
                              }}
                            >
                              <ModelSelectorLogo provider={m.logo} />
                              <ModelSelectorName>{m.name}</ModelSelectorName>
                            </ModelSelectorItem>
                          ))}
                      </ModelSelectorGroup>
                    ))}
                  </ModelSelectorList>
                </ModelSelectorContent>
              </ModelSelector>
            </PromptInputTools>
            <PromptInputSubmit
              status={status}
              onStop={() => {
                stop()
                transport.stopGeneration(chatId)
              }}
            />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  )
}

type MessagePart = ChatMessage["parts"][number]
type ToolPart = Extract<MessagePart, { toolCallId: string }>

type Block =
  | { kind: "text"; key: string; text: string }
  | { kind: "tools"; key: string; parts: ToolPart[] }
  | { kind: "screen"; key: string; image: string }

// Keeps parts in order and collects consecutive tool calls into one group.
function groupParts(parts: MessagePart[]) {
  const blocks: Block[] = []
  parts.forEach((part, index) => {
    const previous = blocks.at(-1)
    if (part.type === "text" && part.text) {
      if (previous?.kind === "text") previous.text += part.text
      else blocks.push({ kind: "text", key: `text-${index}`, text: part.text })
    } else if (part.type === "tool-showScreen" && part.output) {
      blocks.push({
        kind: "screen",
        key: part.toolCallId,
        image: part.output.image,
      })
    } else if (isToolUIPart(part)) {
      if (previous?.kind === "tools") previous.parts.push(part)
      else blocks.push({ kind: "tools", key: part.toolCallId, parts: [part] })
    }
  })
  return blocks
}

function isPending(part: ToolPart) {
  return part.state === "input-streaming" || part.state === "input-available"
}

type ToolSummary = {
  icon: LucideIcon
  // Present, past, and base forms of the action.
  verbs: [string, string, string]
  target?: string
  detail?: string
  output?: string
}

const appNames = {
  browser: "the browser",
  terminal: "a terminal",
  files: "the file manager",
}

function at(x?: number, y?: number) {
  return x === undefined || y === undefined ? undefined : `${x}, ${y}`
}

function describeTool(part: ToolPart): ToolSummary {
  switch (part.type) {
    case "tool-bash": {
      const command = part.input?.command
      const result = part.output
      return {
        icon: TerminalIcon,
        verbs: ["Running", "Ran", "run"],
        target: command?.split("\n")[0],
        detail: result?.timedOut
          ? "Timed out"
          : result && result.exitCode !== 0
            ? `Exit ${result.exitCode ?? "?"}`
            : undefined,
        output: result && `$ ${command}\n${result.output || "(no output)"}`,
      }
    }
    case "tool-readFile":
      return {
        icon: FileTextIcon,
        verbs: ["Reading", "Read", "read"],
        target: part.input?.path,
        output: part.output && (part.output.content || "(empty file)"),
      }
    case "tool-writeFile":
      return {
        icon: FilePenIcon,
        verbs: ["Writing", "Wrote", "write"],
        target: part.input?.path,
        output: part.output && (part.input.content || "(empty file)"),
      }
    case "tool-listFiles": {
      const result = part.output
      const lines = result?.entries.map((entry) =>
        entry.type === "directory" ? `${entry.name}/` : entry.name
      )
      if (result && lines && result.total > lines.length) {
        lines.push(`... and ${result.total - lines.length} more`)
      }
      return {
        icon: FolderOpenIcon,
        verbs: ["Listing", "Listed", "list"],
        target: result?.path ?? part.input?.path ?? "files",
        detail: result && `${result.total} items`,
        output: lines && (lines.join("\n") || "(empty directory)"),
      }
    }
    case "tool-mouseClick": {
      const input = part.input
      return {
        icon: MousePointerClickIcon,
        verbs:
          input?.clicks === 2
            ? ["Double-clicking", "Double-clicked", "double-click"]
            : input?.button === "right"
              ? ["Right-clicking", "Right-clicked", "right-click"]
              : ["Clicking", "Clicked", "click"],
        detail: at(input?.x, input?.y),
      }
    }
    case "tool-mouseMove":
      return {
        icon: MousePointer2Icon,
        verbs: ["Moving the mouse", "Moved the mouse", "move the mouse"],
        detail: at(part.input?.x, part.input?.y),
      }
    case "tool-mouseDrag": {
      const input = part.input
      const from = at(input?.startX, input?.startY)
      const to = at(input?.endX, input?.endY)
      return {
        icon: MoveIcon,
        verbs: ["Dragging", "Dragged", "drag"],
        detail: from && to ? `${from} → ${to}` : undefined,
      }
    }
    case "tool-mouseScroll":
      return {
        icon: MouseIcon,
        verbs: ["Scrolling", "Scrolled", "scroll"],
        target: part.input?.direction,
      }
    case "tool-keyboardType":
      return {
        icon: TypeIcon,
        verbs: ["Typing", "Typed", "type"],
        target: part.input?.text && `"${part.input.text}"`,
        output:
          part.output && part.input.text.length > 80
            ? part.input.text
            : undefined,
      }
    case "tool-keyboardPress":
      return {
        icon: KeyboardIcon,
        verbs: ["Pressing", "Pressed", "press"],
        target: part.input?.keys,
      }
    case "tool-openApp": {
      const input = part.input
      return {
        icon: AppWindowIcon,
        verbs: ["Opening", "Opened", "open"],
        target: input?.target || (input?.app && appNames[input.app]),
      }
    }
    case "tool-wait":
      return {
        icon: ClockIcon,
        verbs: ["Waiting", "Waited", "wait"],
        detail:
          part.input?.seconds === undefined
            ? undefined
            : `${part.input.seconds}s`,
      }
    case "tool-viewScreen":
      return {
        icon: EyeIcon,
        verbs: [
          "Looking at the screen",
          "Looked at the screen",
          "view the screen",
        ],
      }
    case "tool-showScreen":
      return {
        icon: MonitorIcon,
        verbs: [
          "Capturing the screen",
          "Captured the screen",
          "capture the screen",
        ],
      }
    default:
      return {
        icon: WrenchIcon,
        verbs: ["Using a tool", "Used a tool", "use a tool"],
      }
  }
}

function ToolRow({ part, streaming }: { part: ToolPart; streaming: boolean }) {
  const { icon: Icon, verbs, target, detail, output } = describeTool(part)
  const [doing, done, base] = verbs
  const running = streaming && isPending(part)
  const failed = part.state === "output-error"
  const stopped = !running && isPending(part)

  const action = running
    ? doing
    : failed
      ? `Failed to ${base}`
      : stopped
        ? `Stopped ${doing.toLowerCase()}`
        : done
  const content = failed ? part.errorText.replace(/^Error: /, "") : output

  const line = (
    <TraceLine status={running ? "running" : failed ? "error" : undefined}>
      <TraceIcon>
        <Icon />
      </TraceIcon>
      <TraceTitle>{target ? `${action} ${target}` : action}</TraceTitle>
      {detail && <TraceDescription>{detail}</TraceDescription>}
    </TraceLine>
  )

  if (!content) return line

  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <CodeBlock size="sm" variant={failed ? "destructive" : "default"}>
          <CodeBlockActions>
            <CodeBlockCopyButton value={content} />
          </CodeBlockActions>
          <CodeBlockContent wrap className="max-h-64">
            {content}
          </CodeBlockContent>
        </CodeBlock>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}

function Screenshot({ image }: { image: string }) {
  const props = {
    base64: image,
    mediaType: "image/jpeg",
    // Required by the component's type but unused when rendering.
    uint8Array: new Uint8Array(),
  }

  return (
    <Dialog>
      <DialogTrigger
        aria-label="Enlarge screenshot"
        className="w-full cursor-zoom-in overflow-hidden rounded-lg border outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Image
          {...props}
          alt="Screenshot of the sandbox screen"
          className="w-full"
        />
      </DialogTrigger>
      <DialogContent className="w-fit sm:max-w-[min(72rem,calc(100%-2rem))]">
        <DialogTitle className="sr-only">Screenshot</DialogTitle>
        <Image
          {...props}
          alt="Screenshot of the sandbox screen"
          className="max-h-[calc(100dvh-4rem)]"
        />
      </DialogContent>
    </Dialog>
  )
}

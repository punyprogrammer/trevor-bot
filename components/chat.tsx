"use client"

import { useChat } from "@ai-sdk/react"
import {
  useLoadTranscript,
  useTriggerChatTransport,
} from "@trigger.dev/sdk/chat/react"
import type { UIMessage } from "ai"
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
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
import {
  defaultModel,
  modelProviders,
  models,
  type ChatModel,
} from "@/lib/models"
import type { chatAgent } from "@/trigger/chat"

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
      initialMessages={messages}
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
  initialMessages: UIMessage[]
  transport: ReturnType<typeof useTriggerChatTransport<typeof chatAgent>>
}) {
  const [model, setModel] = useState<ChatModel>(defaultModel)
  const [selectorOpen, setSelectorOpen] = useState(false)
  const { messages, sendMessage, status, stop } = useChat({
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
  const waiting =
    busy &&
    !(
      last?.role === "assistant" &&
      last.parts.some((part) => part.type === "text" && part.text)
    )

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
            const text = message.parts
              .map((part) => (part.type === "text" ? part.text : ""))
              .join("")
            if (!text) return null

            return (
              <Message key={message.id} from={message.role}>
                <MessageContent>
                  <MessageResponse>{text}</MessageResponse>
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

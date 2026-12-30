// Model IDs from the Neon AI Gateway catalog.
export const models = [
  {
    id: "claude-haiku-5-5",
    name: "Claude Haiku 5.5",
    provider: "Anthropic",
    logo: "anthropic",
  },
  {
    id: "claude-sonnet-5-6",
    name: "Claude Sonnet 5.6",
    provider: "Anthropic",
    logo: "anthropic",
  },
  {
    id: "claude-opus-5-6",
    name: "Claude Opus 5.6",
    provider: "Anthropic",
    logo: "anthropic",
  },
  { id: "gpt-6-luna", name: "GPT-6 Luna", provider: "OpenAI", logo: "openai" },
  {
    id: "gpt-6-2-sol",
    name: "GPT-6.2 Sol",
    provider: "OpenAI",
    logo: "openai",
  },
  {
    id: "gpt-6-3-astra",
    name: "GPT-6.3 Astra",
    provider: "OpenAI",
    logo: "openai",
  },
  {
    id: "gemini-3-8-flash",
    name: "Gemini 3.8 Flash",
    provider: "Google",
    logo: "google",
  },
  {
    id: "gemini-4-hydrogen",
    name: "Gemini 4 Hydrogen",
    provider: "Google",
    logo: "google",
  },
  { id: "grok-4-7", name: "Grok 4.7", provider: "xAI", logo: "xai" },
] as const

export type ChatModel = (typeof models)[number]

export const defaultModel: ChatModel = models[0]

export const modelProviders = [...new Set(models.map((m) => m.provider))]

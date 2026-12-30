import { and, desc, eq } from "drizzle-orm"

import { db } from "./index"
import { bots, chatMembers, chats, type NewBot } from "./schema"

export function getBots(userId: string, limit = 50) {
  return db
    .select()
    .from(bots)
    .where(eq(bots.userId, userId))
    .orderBy(desc(bots.createdAt))
    .limit(limit)
}

export async function getBot(userId: string, botId: string) {
  const [bot] = await db
    .select()
    .from(bots)
    .where(and(eq(bots.id, botId), eq(bots.userId, userId)))
  return bot
}

export function createBotWithChat(values: NewBot) {
  return db.transaction(async (tx) => {
    const [bot] = await tx.insert(bots).values(values).returning()
    const [chat] = await tx
      .insert(chats)
      .values({ userId: bot.userId, kind: "direct" })
      .returning()
    await tx.insert(chatMembers).values({ chatId: chat.id, botId: bot.id })

    return { bot, chat }
  })
}

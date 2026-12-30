import { and, asc, desc, eq, inArray } from "drizzle-orm"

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

export async function updateBot(
  userId: string,
  botId: string,
  values: Pick<NewBot, "name" | "job" | "avatar" | "instructions">
) {
  const [bot] = await db
    .update(bots)
    .set(values)
    .where(and(eq(bots.id, botId), eq(bots.userId, userId)))
    .returning()
  return bot
}

export async function deleteBot(userId: string, botId: string) {
  return db.transaction(async (tx) => {
    const [owned] = await tx
      .select({ id: bots.id })
      .from(bots)
      .where(and(eq(bots.id, botId), eq(bots.userId, userId)))
    if (!owned) return undefined

    const memberships = await tx
      .select({ chatId: chatMembers.chatId })
      .from(chatMembers)
      .innerJoin(chats, eq(chats.id, chatMembers.chatId))
      .where(and(eq(chatMembers.botId, botId), eq(chats.userId, userId)))

    const [bot] = await tx
      .delete(bots)
      .where(and(eq(bots.id, botId), eq(bots.userId, userId)))
      .returning()

    const chatIds = memberships.map((membership) => membership.chatId)
    if (chatIds.length > 0) {
      const remaining = await tx
        .select({ chatId: chatMembers.chatId })
        .from(chatMembers)
        .where(inArray(chatMembers.chatId, chatIds))
      const occupied = new Set(remaining.map((row) => row.chatId))
      const emptyChatIds = chatIds.filter((chatId) => !occupied.has(chatId))
      if (emptyChatIds.length > 0) {
        await tx
          .delete(chats)
          .where(and(eq(chats.userId, userId), inArray(chats.id, emptyChatIds)))
      }
    }

    return bot
  })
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

// The chat agent runs outside a request, so it has no Clerk session.
// Access is checked before a session token is issued for this chat ID.
export async function getChatBot(chatId: string) {
  const [row] = await db
    .select({ bot: bots })
    .from(chatMembers)
    .innerJoin(chats, eq(chats.id, chatMembers.chatId))
    .innerJoin(bots, eq(bots.id, chatMembers.botId))
    .where(and(eq(chats.id, chatId), eq(bots.userId, chats.userId)))
    .orderBy(asc(chatMembers.joinedAt))
    .limit(1)
  return row?.bot
}

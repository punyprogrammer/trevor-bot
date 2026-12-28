import { and, desc, eq } from "drizzle-orm"

import { db } from "./index"
import { bots, type NewBot } from "./schema"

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

export async function createBot(values: NewBot) {
  const [bot] = await db.insert(bots).values(values).returning()
  return bot
}

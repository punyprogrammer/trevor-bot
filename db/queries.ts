import { desc } from "drizzle-orm"

import { db } from "./index"
import { todos, type NewTodo } from "./schema"

export function getTodos(limit = 50) {
  return db.select().from(todos).orderBy(desc(todos.createdAt)).limit(limit)
}

export async function createTodo(values: NewTodo) {
  const [todo] = await db.insert(todos).values(values).returning()
  return todo
}

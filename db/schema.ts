import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core"
import { createInsertSchema } from "drizzle-zod"
import { nanoid } from "nanoid"
import { z } from "zod"

export const bots = pgTable(
  "bots",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => nanoid()),
    // Clerk user ID
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    // Seed for the bot's face
    avatar: text("avatar")
      .notNull()
      .$defaultFn(() => nanoid()),
    job: text("job").notNull(),
    instructions: text("instructions"),
    sandboxId: text("sandbox_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("bots_user_id_idx").on(table.userId)]
)

export type Bot = typeof bots.$inferSelect
export type NewBot = typeof bots.$inferInsert

export const insertBotSchema = createInsertSchema(bots, {
  name: (schema) => schema.trim().min(1, "Give your bot a name.").max(50),
  job: (schema) => schema.trim().min(1, "Give your bot a job.").max(100),
  avatar: (schema) => schema.trim().min(1).max(64),
  instructions: (schema) => schema.trim().max(2000),
})

// Fields a user may set. Ownership and sandbox IDs stay server-side.
export const createBotSchema = insertBotSchema
  .pick({ name: true, job: true, avatar: true, instructions: true })
  .required({ avatar: true })

export type CreateBotInput = z.infer<typeof createBotSchema>

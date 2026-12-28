import { config } from "dotenv"
import { defineConfig } from "drizzle-kit"

import { toPgConnectionString } from "./db/connection"

config({ path: [".env.local", ".env"], quiet: true })

// Schema pushes need the direct connection; the pooled one drops session state.
const url = process.env.DATABASE_URL_UNPOOLED

export default defineConfig({
  schema: "./db/schema.ts",
  dialect: "postgresql",
  dbCredentials: {
    url: url ? toPgConnectionString(url) : "",
  },
})

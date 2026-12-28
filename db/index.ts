import { parseEnv } from "@neon/env"
import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"

import neonConfig from "../neon"
import { toPgConnectionString } from "./connection"
import * as schema from "./schema"

function createPool() {
  const { postgres } = parseEnv(neonConfig, ["DATABASE_URL"])
  const pool = new Pool({
    connectionString: toPgConnectionString(postgres.databaseUrl),
  })

  // Neon closes idle connections when the compute scales to zero.
  pool.on("error", (error) => {
    console.error("Postgres pool error:", error.message)
  })

  return pool
}

// Reuse one pool across hot reloads in development.
const globalForDb = globalThis as unknown as { pgPool?: Pool }

export const pool = globalForDb.pgPool ?? createPool()

if (process.env.NODE_ENV !== "production") {
  globalForDb.pgPool = pool
}

export const db = drizzle(pool, { schema })

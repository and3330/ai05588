import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  keepAlive: true,
});

// The managed Postgres server periodically terminates idle connections
// ("terminating connection due to administrator command"). node-postgres emits
// these as an 'error' event on the idle client; without a listener Node treats
// it as an unhandled 'error' and crashes the whole process. Logging it here
// keeps the API server alive — the pool transparently reconnects on next query.
pool.on("error", (err) => {
  console.error("Postgres pool idle-client error (recovered):", err.message);
});

export const db = drizzle(pool, { schema });

export * from "./schema";

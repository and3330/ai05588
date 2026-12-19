import { pool } from "@workspace/db";
import { seedDigitalProducts } from "./seed-digital-products";

// Manual run: pnpm --filter @workspace/api-server exec tsx src/run-seed-digital-products.ts
// (The server also runs the same seed at startup.) Safe to repeat.
const result = await seedDigitalProducts();
console.log(`Digital products seed finished. Created: ${result.created.join(", ") || "none"}. Updated: ${result.updated.join(", ") || "none"}. Unchanged: ${result.skipped.join(", ") || "none"}.`);
await pool.end();

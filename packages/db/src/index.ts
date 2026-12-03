import type { NeonHttpDatabase } from "drizzle-orm/neon-http";
import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "./schema";

export * from "./schema";
export { schema };

export type Database = NeonHttpDatabase<typeof schema>;

let cached: Database | null = null;

export function createDb(url = process.env.DATABASE_URL): Database {
  if (!url) throw new Error("DATABASE_URL ausente");
  if (cached) return cached;
  const sql = neon(url);
  cached = drizzle(sql, { schema });
  return cached;
}

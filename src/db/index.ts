import { mkdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema";

/** Open a database and bring it up to date. With no folder it lives in memory. */
export async function openDb(dataDir?: string) {
  if (dataDir) mkdirSync(path.dirname(dataDir), { recursive: true });
  const db = drizzle({ client: new PGlite(dataDir), schema, casing: "snake_case" });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  return db;
}
export type Db = Awaited<ReturnType<typeof openDb>>;

// Only one process and connection may use the data folder, so keep a single
// connection across hot reloads.
const store = globalThis as typeof globalThis & { sidelineDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  store.sidelineDb ??= openDb(process.env.SIDELINE_DATA_DIR ?? path.join(process.cwd(), ".data", "sideline"));
  return store.sidelineDb;
}

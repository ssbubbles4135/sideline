import { mkdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema";

async function prepare(client: PGlite) {
  const db = drizzle({ client, schema, casing: "snake_case" });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  return db;
}
export type Db = Awaited<ReturnType<typeof prepare>>;

/** Open a database and bring it up to date. With no folder it lives in memory. */
export async function openDb(dataDir?: string): Promise<Db> {
  if (dataDir) mkdirSync(path.dirname(dataDir), { recursive: true });
  return prepare(new PGlite(dataDir));
}

// Only one connection may use the data folder, so keep it across hot reloads.
// Each reload still re-checks migrations, one at a time, so a schema change in
// development does not need a restart.
export const dataDir = () => process.env.SIDELINE_DATA_DIR ?? path.join(process.cwd(), ".data", "sideline");

const store = globalThis as typeof globalThis & { sidelineClient?: PGlite; sidelineReady?: Promise<unknown> };
let current: Promise<Db> | undefined;

export function getDb(): Promise<Db> {
  if (current) return current;
  if (!store.sidelineClient) {
    mkdirSync(path.dirname(dataDir()), { recursive: true });
    store.sidelineClient = new PGlite(dataDir());
  }
  const client = store.sidelineClient;
  current = (store.sidelineReady ?? Promise.resolve()).catch(() => {}).then(() => prepare(client));
  store.sidelineReady = current;
  return current;
}

import path from "node:path";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { dataDir, getDb, type Db } from "@/db";
import { claimUnownedTeams } from "@/db/members";
import { accounts, sessions, users, verifications } from "@/db/schema";
import { authSecret } from "./secret";

const DAY = 60 * 60 * 24;

/** Until BETTER_AUTH_URL is set, sign-in only works on this computer. */
const LOCAL = { allowedHosts: ["localhost:*", "127.0.0.1:*"], protocol: "http" as const };

export function createAuth(db: Db, secret: string) {
  return betterAuth({
    appName: "Sideline",
    secret,
    baseURL: process.env.BETTER_AUTH_URL ?? LOCAL,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user: users, session: sessions, account: accounts, verification: verifications },
    }),
    session: { expiresIn: 30 * DAY, updateAge: DAY },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      revokeSessionsOnPasswordReset: true,
      // No email service is connected yet, so whoever runs the app passes the link on.
      sendResetPassword: async ({ user, url }) => {
        console.info(`Password reset link for ${user.email} (works for one hour): ${url}`);
      },
    },
    databaseHooks: { user: { create: { after: async (user) => { await claimUnownedTeams(db, user.id); } } } },
    telemetry: { enabled: false },
  });
}

let current: Promise<ReturnType<typeof createAuth>> | undefined;

export function getAuth() {
  current ??= getDb().then((db) => createAuth(db, authSecret(path.dirname(dataDir()))));
  return current;
}

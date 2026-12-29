import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { openDb } from "@/db";
import { accounts, teamMembers, teams } from "@/db/schema";
import { safeNext } from "./next-path";
import { authSecret } from "./secret";
import { createAuth } from "./server";

describe("accounts", () => {
  it("signs up, signs in, resets a password, and gives older teams to the first coach only", async () => {
    const db = await openDb();
    const [team] = await db.insert(teams).values({ name: "Before accounts", format: "5v5", halfMinutes: 20, subMinutes: 5 }).returning();
    const auth = createAuth(db, randomUUID() + randomUUID());
    const headers = new Headers({ host: "localhost:3000" });
    const [password, changed] = [randomUUID(), randomUUID()];

    const first = await auth.api.signUpEmail({ headers, body: { name: "First", email: "first@example.com", password } });
    await db.insert(teams).values({ name: "Also unowned", format: "5v5", halfMinutes: 20, subMinutes: 5 });
    await auth.api.signUpEmail({ headers, body: { name: "Second", email: "second@example.com", password } });
    expect(await db.select().from(teamMembers)).toMatchObject([{ teamId: team!.id, userId: first.user.id, role: "head" }]);

    await expect(auth.api.signUpEmail({ headers, body: { name: "Short", email: "short@example.com", password: "short" } })).rejects.toThrow();
    await expect(auth.api.signInEmail({ headers, body: { email: "first@example.com", password: changed } })).rejects.toThrow();
    expect(JSON.stringify(await db.select().from(accounts))).not.toContain(password);

    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await auth.api.requestPasswordReset({ headers, body: { email: "first@example.com", redirectTo: "/reset-password" } });
    await vi.waitFor(() => expect(log).toHaveBeenCalled());
    const token = /reset-password\/([^?]+)/.exec(String(log.mock.calls[0]![0]))![1]!;
    log.mockRestore();
    await auth.api.resetPassword({ headers, body: { newPassword: changed, token } });
    await expect(auth.api.signInEmail({ headers, body: { email: "first@example.com", password } })).rejects.toThrow();
    expect((await auth.api.signInEmail({ headers, body: { email: "first@example.com", password: changed } })).user.name).toBe("First");
    await expect(auth.api.resetPassword({ headers, body: { newPassword: password, token } })).rejects.toThrow();

    // A request claiming to be for another address must not get a link to that address.
    const forged = new Headers({ host: "evil.example" });
    await expect(auth.api.requestPasswordReset({ headers: forged, body: { email: "first@example.com" } })).rejects.toThrow();
  }, 30_000);

  it("only follows links inside the app after signing in", () => {
    expect(safeNext("/invite/abc?x=1")).toBe("/invite/abc?x=1");
    for (const bad of [undefined, "", "https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "javascript:alert(1)", ["/a"]]) {
      expect(safeNext(bad), String(bad)).toBe("/");
    }
  });

  it("makes one private signing key and keeps it", () => {
    vi.stubEnv("BETTER_AUTH_SECRET", "");
    const folder = mkdtempSync(path.join(tmpdir(), "sideline-"));
    try {
      const secret = authSecret(folder);
      expect(secret).toHaveLength(64);
      expect(authSecret(folder)).toBe(secret);
      expect(statSync(path.join(folder, "auth-secret")).mode & 0o777).toBe(0o600);
    } finally {
      rmSync(folder, { recursive: true });
      vi.unstubAllEnvs();
    }
  });
});

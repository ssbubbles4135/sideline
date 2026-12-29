import { createHash, randomBytes } from "node:crypto";
import { and, asc, count, eq, gt, notExists, sql } from "drizzle-orm";
import type { Db } from "./index";
import { teamInvites, teamMembers, teams, users, type Role } from "./schema";

const INVITE_MS = 7 * 86_400_000;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function teamRole(db: Db, userId: string, teamId: string): Promise<Role | null> {
  const [member] = await db.select({ role: teamMembers.role }).from(teamMembers)
    .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)));
  return member?.role ?? null;
}

/**
 * Teams made before accounts existed go to the first person to sign up. Nobody
 * after that can pick them up this way.
 */
export async function claimUnownedTeams(db: Db, userId: string): Promise<number> {
  const [all] = await db.select({ total: count() }).from(users);
  if (all!.total !== 1) return 0;
  const unowned = await db.select({ id: teams.id }).from(teams)
    .where(notExists(db.select({ one: sql`1` }).from(teamMembers).where(eq(teamMembers.teamId, teams.id))));
  if (unowned.length) {
    await db.insert(teamMembers).values(unowned.map(({ id }) => ({ teamId: id, userId, role: "head" as const }))).onConflictDoNothing();
  }
  return unowned.length;
}

/** Make a link that lets one person join as an assistant. The token is only available now. */
export async function createInvite(db: Db, teamId: string, now = new Date()): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  await db.insert(teamInvites).values({ teamId, tokenHash: hash(token), expiresAt: new Date(now.getTime() + INVITE_MS) });
  return token;
}

export async function findInvite(db: Db, token: string, now = new Date()) {
  const [invite] = await db.select({ teamId: teams.id, teamName: teams.name }).from(teamInvites)
    .innerJoin(teams, eq(teams.id, teamInvites.teamId))
    .where(and(eq(teamInvites.tokenHash, hash(token)), gt(teamInvites.expiresAt, now)));
  return invite ?? null;
}

/** The team's coaches, head coach first, and how many invite links still work. */
export async function listCoaches(db: Db, teamId: string, now = new Date()) {
  const [coaches, [open]] = await Promise.all([
    db.select({ id: users.id, name: users.name, email: users.email, role: teamMembers.role }).from(teamMembers)
      .innerJoin(users, eq(users.id, teamMembers.userId)).where(eq(teamMembers.teamId, teamId))
      .orderBy(asc(teamMembers.role), asc(teamMembers.createdAt)),
    db.select({ total: count() }).from(teamInvites).where(and(eq(teamInvites.teamId, teamId), gt(teamInvites.expiresAt, now))),
  ]);
  return { coaches, openInvites: open!.total };
}

/** Use an invite. Returns the team, or null if the link was used, cancelled or has expired. */
export async function acceptInvite(db: Db, userId: string, token: string, now = new Date()): Promise<string | null> {
  return db.transaction(async (tx) => {
    const invite = await findInvite(tx as unknown as Db, token, now);
    if (!invite) return null;
    // A coach opening their own team's link shouldn't use it up.
    if (await teamRole(tx as unknown as Db, userId, invite.teamId)) return invite.teamId;
    // Deleting first means only one of two people using a link at once can join.
    const used = await tx.delete(teamInvites).where(eq(teamInvites.tokenHash, hash(token))).returning({ id: teamInvites.id });
    if (!used.length) return null;
    await tx.insert(teamMembers).values({ teamId: invite.teamId, userId, role: "assistant" });
    return invite.teamId;
  });
}

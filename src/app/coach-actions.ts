"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { acceptInvite, createInvite } from "@/db/members";
import { checkIns, players, teamInvites, teamMembers } from "@/db/schema";
import { requireCoach } from "@/lib/auth/access";
import { requireUser } from "@/lib/auth/session";
import { scoresSchema } from "@/lib/ratings";
import { idSchema } from "@/lib/validation";
import type { FormState } from "./actions";

// Assistant coaches

/** Returns the path to share. It can't be shown again later. */
export async function inviteCoach(teamId: string): Promise<string> {
  const { db } = await requireCoach(teamId, "head");
  const token = await createInvite(db, teamId);
  revalidatePath(`/teams/${teamId}/settings`);
  return `/invite/${token}`;
}

export async function cancelInvites(teamId: string) {
  const { db } = await requireCoach(teamId, "head");
  await db.delete(teamInvites).where(eq(teamInvites.teamId, teamId));
  revalidatePath(`/teams/${teamId}/settings`);
}

export async function removeCoach(teamId: string, userId: string) {
  const { db } = await requireCoach(teamId, "head");
  await db.delete(teamMembers).where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId), eq(teamMembers.role, "assistant")));
  revalidatePath(`/teams/${teamId}/settings`);
}

export async function leaveTeam(teamId: string) {
  const { db, user } = await requireCoach(teamId);
  await db.delete(teamMembers).where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, user.id), eq(teamMembers.role, "assistant")));
  redirect("/");
}

export async function joinTeam(token: string) {
  const user = await requireUser(`/invite/${encodeURIComponent(token)}`);
  const teamId = await acceptInvite(await getDb(), user.id, token);
  redirect(teamId ? `/teams/${teamId}` : `/invite/${encodeURIComponent(token)}`);
}

// Player ratings

export async function addCheckIn(teamId: string, playerId: string, _: FormState, form: FormData): Promise<FormState> {
  const { db, user } = await requireCoach(teamId);
  const values = Object.fromEntries(form);
  const scores = scoresSchema.safeParse(values);
  const note = String(values.note ?? "").trim();
  if (!scores.success) return { error: "Choose a level from the list." };
  if (!Object.values(scores.data).some((s) => s !== undefined)) return { error: "Rate at least one skill." };
  if (note.length > 1000) return { error: "Keep the note under 1,000 characters." };
  const [player] = await db.select({ id: players.id }).from(players)
    .where(and(eq(players.id, idSchema.parse(playerId)), eq(players.teamId, teamId), eq(players.archived, false)));
  if (!player) return { error: "This player is no longer on the roster." };
  await db.insert(checkIns).values({ playerId, authorId: user.id, scores: scores.data, note });
  revalidatePath(`/teams/${teamId}/roster`, "layout");
  return { savedAt: Date.now() };
}

/** Coaches can delete their own check-ins. The head coach can delete any. */
export async function deleteCheckIn(teamId: string, checkInId: string) {
  const { db, user, role } = await requireCoach(teamId);
  const [found] = await db.select({ id: checkIns.id, authorId: checkIns.authorId }).from(checkIns)
    .innerJoin(players, eq(players.id, checkIns.playerId))
    .where(and(eq(checkIns.id, idSchema.parse(checkInId)), eq(players.teamId, teamId)));
  if (found && (role === "head" || found.authorId === user.id)) await db.delete(checkIns).where(eq(checkIns.id, found.id));
  revalidatePath(`/teams/${teamId}/roster`, "layout");
}

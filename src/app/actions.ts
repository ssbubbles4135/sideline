"use server";

import { and, eq, gte, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { getDb } from "@/db";
import { checkIns, contacts, games, notes, players, scheduleEvents, teamMembers, teams } from "@/db/schema";
import { requireCoach } from "@/lib/auth/access";
import { requireUser } from "@/lib/auth/session";
import { contactSchema, gameSchema, idSchema, noteSchema, playerSchema, teamSchema } from "@/lib/validation";

export type FormState = { error?: string; savedAt?: number };

// Server actions can be called with anything, so every input is checked here
// even though the forms check it too.
function parse<T extends z.ZodType>(schema: T, form: FormData) {
  const result = schema.safeParse(Object.fromEntries(form));
  return result.success
    ? { data: result.data, error: undefined }
    : { data: undefined, error: result.error.issues[0]?.message ?? "Check the form and try again." };
}

const saved = (): FormState => ({ savedAt: Date.now() });

export async function createTeam(_: FormState, form: FormData): Promise<FormState> {
  const { data, error } = parse(teamSchema, form);
  if (!data) return { error };
  const user = await requireUser();
  const db = await getDb();
  const team = await db.transaction(async (tx) => {
    const [created] = await tx.insert(teams).values(data).returning({ id: teams.id });
    await tx.insert(teamMembers).values({ teamId: created!.id, userId: user.id, role: "head" });
    return created;
  });
  redirect(`/teams/${team!.id}/roster`);
}

export async function updateTeam(teamId: string, _: FormState, form: FormData): Promise<FormState> {
  const { db } = await requireCoach(teamId, "head");
  const { data, error } = parse(teamSchema, form);
  if (!data) return { error };
  await db.update(teams).set(data).where(eq(teams.id, idSchema.parse(teamId)));
  revalidatePath(`/teams/${teamId}`, "layout");
  return saved();
}

export async function deleteTeam(teamId: string) {
  const { db } = await requireCoach(teamId, "head");
  await db.delete(teams).where(eq(teams.id, idSchema.parse(teamId)));
  redirect("/");
}

export async function addPlayer(teamId: string, _: FormState, form: FormData): Promise<FormState> {
  const { db } = await requireCoach(teamId);
  const { data, error } = parse(playerSchema, form);
  if (!data) return { error };
  await db.insert(players).values({ ...data, teamId: idSchema.parse(teamId) });
  revalidatePath(`/teams/${teamId}/roster`);
  return saved();
}

export async function updatePlayer(teamId: string, playerId: string, _: FormState, form: FormData): Promise<FormState> {
  const { db } = await requireCoach(teamId);
  const { data, error } = parse(playerSchema, form);
  if (!data) return { error };
  await db.update(players).set(data).where(and(eq(players.id, idSchema.parse(playerId)), eq(players.teamId, idSchema.parse(teamId))));
  revalidatePath(`/teams/${teamId}/roster`);
  return saved();
}

/** Hides the player, and deletes their family's contact details and their ratings. */
export async function removePlayer(teamId: string, playerId: string) {
  const { db } = await requireCoach(teamId);
  await db.transaction(async (tx) => {
    const removed = await tx.update(players).set({ archived: true })
      .where(and(eq(players.id, idSchema.parse(playerId)), eq(players.teamId, idSchema.parse(teamId))))
      .returning({ id: players.id });
    if (!removed.length) return;
    await tx.delete(contacts).where(eq(contacts.playerId, playerId));
    await tx.delete(checkIns).where(eq(checkIns.playerId, playerId));
    // Free up any snack turns this family still had.
    await tx.update(scheduleEvents).set({ snackPlayerId: null })
      .where(and(eq(scheduleEvents.snackPlayerId, playerId), gte(scheduleEvents.startsAt, new Date())));
  });
  revalidatePath(`/teams/${teamId}`, "layout");
}

export async function addContact(teamId: string, playerId: string, _: FormState, form: FormData): Promise<FormState> {
  const { db } = await requireCoach(teamId);
  const { data, error } = parse(contactSchema, form);
  if (!data) return { error };
  const [player] = await db.select({ id: players.id }).from(players)
    .where(and(eq(players.id, idSchema.parse(playerId)), eq(players.teamId, teamId), eq(players.archived, false)));
  if (!player) return { error: "This player is no longer on the roster." };
  await db.insert(contacts).values({ ...data, playerId });
  revalidatePath(`/teams/${teamId}/roster`);
  return saved();
}

export async function removeContact(teamId: string, contactId: string) {
  const { db } = await requireCoach(teamId);
  const squad = db.select({ id: players.id }).from(players).where(eq(players.teamId, teamId));
  await db.delete(contacts).where(and(eq(contacts.id, idSchema.parse(contactId)), inArray(contacts.playerId, squad)));
  revalidatePath(`/teams/${teamId}/roster`);
}

export async function createGame(teamId: string, _: FormState, form: FormData): Promise<FormState> {
  const { db } = await requireCoach(teamId);
  const { data, error } = parse(gameSchema, form);
  if (!data) return { error };
  const [team] = await db.select().from(teams).where(eq(teams.id, idSchema.parse(teamId)));
  if (!team) return { error: "This team no longer exists." };
  const { format, halfMinutes, subMinutes } = team;
  const [game] = await db.insert(games).values({ ...data, teamId, format, halfMinutes, subMinutes }).returning({ id: games.id });
  redirect(`/games/${game!.id}`);
}

export async function deleteGame(teamId: string, gameId: string) {
  const { db } = await requireCoach(teamId);
  await db.delete(games).where(and(eq(games.id, idSchema.parse(gameId)), eq(games.teamId, teamId)));
  redirect(`/teams/${idSchema.parse(teamId)}`);
}

export async function addNote(teamId: string, _: FormState, form: FormData): Promise<FormState> {
  const { db } = await requireCoach(teamId);
  const { data, error } = parse(noteSchema, form);
  if (!data) return { error };
  await db.insert(notes).values({ ...data, teamId: idSchema.parse(teamId) });
  revalidatePath(`/teams/${teamId}/notes`);
  return saved();
}

export async function updateNote(teamId: string, noteId: string, _: FormState, form: FormData): Promise<FormState> {
  const { db } = await requireCoach(teamId);
  const { data, error } = parse(noteSchema, form);
  if (!data) return { error };
  await db.update(notes).set(data).where(and(eq(notes.id, idSchema.parse(noteId)), eq(notes.teamId, teamId)));
  revalidatePath(`/teams/${teamId}/notes`);
  return saved();
}

export async function removeNote(teamId: string, noteId: string) {
  const { db } = await requireCoach(teamId);
  await db.delete(notes).where(and(eq(notes.id, idSchema.parse(noteId)), eq(notes.teamId, teamId)));
  revalidatePath(`/teams/${teamId}/notes`);
}

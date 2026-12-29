"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fillSnacks, importItems } from "@/db/schedule";
import { boards, games, players, practices, scheduleEvents, teams } from "@/db/schema";
import { FOCUSES } from "@/lib/practice/drills";
import { blocksSchema, buildPlan } from "@/lib/practice/plan";
import { EVENT_KINDS, MAX_ITEMS, scheduleItemSchema, type ScheduleItem } from "@/lib/schedule/types";
import { boardSchema, newBoardSchema, startBoard, type Board } from "@/lib/tactics/board";
import type { Block } from "@/lib/practice/plan";
import { requireCoach } from "@/lib/auth/access";
import { idSchema } from "@/lib/validation";
import type { FormState } from "./actions";

const refresh = (teamId: string) => revalidatePath(`/teams/${teamId}`, "layout");
const firstError = (error: z.ZodError) => error.issues[0]?.message ?? "Check the form and try again.";
const newId = () => crypto.randomUUID();

// Schedule

export async function importSchedule(teamId: string, items: ScheduleItem[]): Promise<{ added: number; updated: number } | { error: string }> {
  const { db } = await requireCoach(teamId);
  const parsed = z.array(scheduleItemSchema).min(1).max(MAX_ITEMS).safeParse(items);
  if (!parsed.success) return { error: "Some events couldn't be read. Choose the file again." };
  const result = await importItems(db, idSchema.parse(teamId), parsed.data);
  refresh(teamId);
  return result;
}

const eventSchema = z.object({
  kind: z.enum(EVENT_KINDS),
  title: z.string().trim().max(120),
  startsAt: z.iso.datetime("Choose a date."),
  timeTbd: z.stringbool(),
  location: z.string().trim().max(200),
}).refine((e) => e.kind === "practice" || e.title, { message: "Enter the opponent." });

export async function saveEvent(teamId: string, eventId: string | null, _: FormState, form: FormData): Promise<FormState> {
  const { db } = await requireCoach(teamId);
  const parsed = eventSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const values = { ...parsed.data, title: parsed.data.title || "Practice", startsAt: new Date(parsed.data.startsAt) };
  const team = idSchema.parse(teamId);
  if (eventId) await db.update(scheduleEvents).set(values).where(and(eq(scheduleEvents.id, idSchema.parse(eventId)), eq(scheduleEvents.teamId, team)));
  else await db.insert(scheduleEvents).values({ ...values, teamId: team });
  refresh(teamId);
  return { savedAt: Date.now() };
}

export async function deleteEvent(teamId: string, eventId: string) {
  const { db } = await requireCoach(teamId);
  await db.delete(scheduleEvents).where(and(eq(scheduleEvents.id, idSchema.parse(eventId)), eq(scheduleEvents.teamId, idSchema.parse(teamId))));
  refresh(teamId);
}

/** Open the game for a scheduled event, creating it the first time. */
export async function startScheduledGame(teamId: string, eventId: string) {
  const { db } = await requireCoach(teamId);
  const [row] = await db.select({ event: scheduleEvents, team: teams }).from(scheduleEvents)
    .innerJoin(teams, eq(teams.id, scheduleEvents.teamId))
    .where(and(eq(scheduleEvents.id, idSchema.parse(eventId)), eq(scheduleEvents.teamId, idSchema.parse(teamId))));
  if (!row) redirect(`/teams/${teamId}`);
  const { format, halfMinutes, subMinutes } = row.team;
  // A double tap must not create two games.
  await db.insert(games).values({ teamId, eventId, opponent: row.event.title, format, halfMinutes, subMinutes }).onConflictDoNothing({ target: games.eventId });
  const [game] = await db.select({ id: games.id }).from(games).where(eq(games.eventId, eventId));
  redirect(`/games/${game!.id}`);
}

// Snacks

const snackSchema = z.object({ playerId: z.union([z.literal(""), idSchema]), note: z.string().trim().max(120) });

export async function assignSnack(teamId: string, eventId: string, value: { playerId: string; note: string }): Promise<boolean> {
  const { db } = await requireCoach(teamId);
  const parsed = snackSchema.safeParse(value);
  if (!parsed.success) return false;
  const team = idSchema.parse(teamId);
  const playerId = parsed.data.playerId || null;
  if (playerId) {
    const [player] = await db.select({ id: players.id }).from(players).where(and(eq(players.id, playerId), eq(players.teamId, team)));
    if (!player) return false;
  }
  await db.update(scheduleEvents).set({ snackPlayerId: playerId, snackNote: parsed.data.note })
    .where(and(eq(scheduleEvents.id, idSchema.parse(eventId)), eq(scheduleEvents.teamId, team)));
  refresh(teamId);
  return true;
}

export async function fillSnackList(teamId: string) {
  const { db } = await requireCoach(teamId);
  await fillSnacks(db, idSchema.parse(teamId));
  refresh(teamId);
}

// Practice plans

const newPracticeSchema = z.object({
  name: z.string().trim().min(1, "Enter a name for this practice.").max(80),
  focus: z.enum(FOCUSES),
  minutes: z.coerce.number("Enter the practice length in minutes.").int().min(20, "Plan at least 20 minutes.").max(150, "Plan at most 150 minutes."),
});

export async function createPractice(teamId: string, eventId: string | null, _: FormState, form: FormData): Promise<FormState> {
  const { db } = await requireCoach(teamId);
  const parsed = newPracticeSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const team = idSchema.parse(teamId);
  if (eventId) {
    const [event] = await db.select({ id: scheduleEvents.id }).from(scheduleEvents)
      .where(and(eq(scheduleEvents.id, idSchema.parse(eventId)), eq(scheduleEvents.teamId, team)));
    if (!event) return { error: "This practice is no longer on the schedule." };
  }
  const { name, focus, minutes } = parsed.data;
  const [created] = await db.insert(practices).values({ teamId: team, eventId, name, blocks: buildPlan(focus, minutes, newId) })
    .onConflictDoNothing({ target: practices.eventId }).returning({ id: practices.id });
  const practice = created ?? (await db.select({ id: practices.id }).from(practices).where(eq(practices.eventId, eventId!)))[0];
  refresh(teamId);
  redirect(`/teams/${teamId}/practice/${practice!.id}`);
}

export async function savePractice(teamId: string, practiceId: string, value: { name: string; blocks: Block[] }): Promise<boolean> {
  const { db } = await requireCoach(teamId);
  const parsed = z.object({ name: z.string().trim().min(1).max(80), blocks: blocksSchema }).safeParse(value);
  if (!parsed.success) return false;
  const saved = await db.update(practices).set(parsed.data)
    .where(and(eq(practices.id, idSchema.parse(practiceId)), eq(practices.teamId, idSchema.parse(teamId)))).returning({ id: practices.id });
  refresh(teamId);
  return saved.length === 1;
}

export async function deletePractice(teamId: string, practiceId: string) {
  const { db } = await requireCoach(teamId);
  await db.delete(practices).where(and(eq(practices.id, idSchema.parse(practiceId)), eq(practices.teamId, idSchema.parse(teamId))));
  refresh(teamId);
  redirect(`/teams/${teamId}/practice`);
}

// Tactics boards

export async function createBoard(teamId: string, _: FormState, form: FormData): Promise<FormState> {
  const { db } = await requireCoach(teamId);
  const parsed = newBoardSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const team = idSchema.parse(teamId);
  const squad = await db.query.players.findMany({
    columns: { id: true }, where: and(eq(players.teamId, team), eq(players.archived, false)),
    orderBy: (p, { asc, sql }) => [sql`${p.number} asc nulls last`, asc(p.name)],
  });
  const { name, format, formation, play } = parsed.data;
  const data = startBoard(format, formation, play, squad.map((p) => p.id), newId);
  const [board] = await db.insert(boards).values({ teamId: team, name, format, formation, data }).returning({ id: boards.id });
  refresh(teamId);
  redirect(`/teams/${teamId}/tactics/${board!.id}`);
}

export async function saveBoard(teamId: string, boardId: string, value: { name: string; data: Board }): Promise<boolean> {
  const { db } = await requireCoach(teamId);
  const parsed = z.object({ name: z.string().trim().min(1).max(60), data: boardSchema }).safeParse(value);
  if (!parsed.success) return false;
  const saved = await db.update(boards).set(parsed.data)
    .where(and(eq(boards.id, idSchema.parse(boardId)), eq(boards.teamId, idSchema.parse(teamId)))).returning({ id: boards.id });
  refresh(teamId);
  return saved.length === 1;
}

export async function deleteBoard(teamId: string, boardId: string) {
  const { db } = await requireCoach(teamId);
  await db.delete(boards).where(and(eq(boards.id, idSchema.parse(boardId)), eq(boards.teamId, idSchema.parse(teamId))));
  refresh(teamId);
  redirect(`/teams/${teamId}/tactics`);
}

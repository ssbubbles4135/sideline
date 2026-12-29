import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { openDb, type Db } from "@/db";
import * as s from "@/db/schema";
import { createInvite } from "@/db/members";

const state = vi.hoisted(() => ({ db: undefined as unknown, user: null as { id: string; name: string; email: string } | null }));

vi.mock("@/db", async (original) => ({ ...(await original<typeof import("@/db")>()), getDb: async () => state.db }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => { throw new Error(`REDIRECT ${to}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
}));
vi.mock("@/lib/auth/session", () => ({
  getUser: async () => state.user,
  requireUser: async () => { if (!state.user) throw new Error("REDIRECT /sign-in"); return state.user; },
}));

const team = await import("./actions");
const planning = await import("./planning-actions");
const coach = await import("./coach-actions");
const { POST } = await import("./api/games/[gameId]/events/route");

let db: Db;
beforeAll(async () => { db = await openDb(); state.db = db; }, 30_000);

const form = (values: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(values)) f.set(k, v); return f; };
const as = (id: string | null) => { state.user = id ? { id, name: id, email: `${id}@example.com` } : null; };
const settings = { format: "5v5", halfMinutes: 20, subMinutes: 5 } as const;

async function makeTeam(name: string, head: string) {
  const [t] = await db.insert(s.teams).values({ name, ...settings }).returning();
  const teamId = t!.id;
  await db.insert(s.teamMembers).values({ teamId, userId: head, role: "head" });
  const [player] = await db.insert(s.players).values({ teamId, name: "Player" }).returning();
  const [contact] = await db.insert(s.contacts).values({ playerId: player!.id, name: "Parent", phone: "555-0100" }).returning();
  const [event] = await db.insert(s.scheduleEvents).values({ teamId, kind: "game", title: "Hawks", startsAt: new Date("2030-01-01") }).returning();
  const [game] = await db.insert(s.games).values({ teamId, opponent: "Hawks", ...settings }).returning();
  const [note] = await db.insert(s.notes).values({ teamId, body: "Private" }).returning();
  const [practice] = await db.insert(s.practices).values({ teamId, name: "P", blocks: [] }).returning();
  const [board] = await db.insert(s.boards).values({ teamId, name: "B", format: "5v5", formation: "1-2-1", data: { tokens: [], lines: [] } }).returning();
  const [checkIn] = await db.insert(s.checkIns).values({ playerId: player!.id, authorId: head, scores: { passing: 2 } }).returning();
  return { teamId, playerId: player!.id, contactId: contact!.id, eventId: event!.id, gameId: game!.id, noteId: note!.id, practiceId: practice!.id, boardId: board!.id, checkInId: checkIn!.id };
}
type Ids = Awaited<ReturnType<typeof makeTeam>>;

const player = form({ name: "Changed", number: "5" });
const item = { importKey: "k", kind: "game" as const, title: "X", startsAt: "2030-02-01T00:00:00.000Z", timeTbd: false, location: "" };

/** Every action, aimed at `teamId` but using the records in `x`. */
const ACTIONS: Record<string, (teamId: string, x: Ids) => Promise<unknown>> = {
  updateTeam: (t) => team.updateTeam(t, {}, form({ name: "Changed", format: "5v5", halfMinutes: "20", subMinutes: "5" })),
  deleteTeam: (t) => team.deleteTeam(t),
  addPlayer: (t) => team.addPlayer(t, {}, player),
  updatePlayer: (t, x) => team.updatePlayer(t, x.playerId, {}, player),
  removePlayer: (t, x) => team.removePlayer(t, x.playerId),
  addContact: (t, x) => team.addContact(t, x.playerId, {}, form({ name: "Mallory", phone: "1" })),
  removeContact: (t, x) => team.removeContact(t, x.contactId),
  createGame: (t) => team.createGame(t, {}, form({ opponent: "Changed" })),
  deleteGame: (t, x) => team.deleteGame(t, x.gameId),
  addNote: (t) => team.addNote(t, {}, form({ body: "Changed" })),
  updateNote: (t, x) => team.updateNote(t, x.noteId, {}, form({ body: "Changed" })),
  removeNote: (t, x) => team.removeNote(t, x.noteId),
  importSchedule: (t) => planning.importSchedule(t, [item]),
  saveEvent: (t, x) => planning.saveEvent(t, x.eventId, {}, form({ kind: "game", title: "Changed", startsAt: item.startsAt, timeTbd: "false", location: "" })),
  deleteEvent: (t, x) => planning.deleteEvent(t, x.eventId),
  startScheduledGame: (t, x) => planning.startScheduledGame(t, x.eventId),
  assignSnack: (t, x) => planning.assignSnack(t, x.eventId, { playerId: x.playerId, note: "Changed" }),
  fillSnackList: (t) => planning.fillSnackList(t),
  createPractice: (t, x) => planning.createPractice(t, x.eventId, {}, form({ name: "Changed", focus: "Passing", minutes: "60" })),
  savePractice: (t, x) => planning.savePractice(t, x.practiceId, { name: "Changed", blocks: [] }),
  deletePractice: (t, x) => planning.deletePractice(t, x.practiceId),
  createBoard: (t) => planning.createBoard(t, {}, form({ name: "Changed", format: "5v5", formation: "1-2-1", play: "Press high" })),
  saveBoard: (t, x) => planning.saveBoard(t, x.boardId, { name: "Changed", data: { tokens: [], lines: [] } }),
  deleteBoard: (t, x) => planning.deleteBoard(t, x.boardId),
  inviteCoach: (t) => coach.inviteCoach(t),
  cancelInvites: (t) => coach.cancelInvites(t),
  removeCoach: (t) => coach.removeCoach(t, "helper"),
  leaveTeam: (t) => coach.leaveTeam(t),
  addCheckIn: (t, x) => coach.addCheckIn(t, x.playerId, {}, form({ passing: "4" })),
  deleteCheckIn: (t, x) => coach.deleteCheckIn(t, x.checkInId),
};
const HEAD_ONLY = ["updateTeam", "deleteTeam", "inviteCoach", "cancelInvites", "removeCoach"];

/** Everything stored for one team, to prove nothing changed. */
async function snapshot({ teamId, playerId }: Ids) {
  const byTeam = [s.players, s.scheduleEvents, s.games, s.notes, s.practices, s.boards, s.teamMembers, s.teamInvites] as const;
  const rows: unknown[] = [await db.select().from(s.teams).where(eq(s.teams.id, teamId))];
  for (const table of byTeam) rows.push(await db.select().from(table).where(eq(table.teamId, teamId)));
  rows.push(await db.select().from(s.contacts).where(eq(s.contacts.playerId, playerId)));
  rows.push(await db.select().from(s.checkIns).where(eq(s.checkIns.playerId, playerId)));
  return rows;
}

let ours: Ids;
let theirs: Ids;
beforeEach(async () => {
  await db.delete(s.teams);
  await db.delete(s.users);
  await db.insert(s.users).values(["head", "helper", "outsider"].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  ours = await makeTeam("Ours", "head");
  theirs = await makeTeam("Theirs", "outsider");
  await db.insert(s.teamMembers).values({ teamId: ours.teamId, userId: "helper", role: "assistant" });
});

describe("who can do what", () => {
  it("covers every action", () => {
    const exported = [...Object.keys(team), ...Object.keys(planning), ...Object.keys(coach)].sort();
    expect([...Object.keys(ACTIONS), "createTeam", "joinTeam"].sort()).toEqual(exported);
  });

  it.each(Object.keys(ACTIONS))("%s is closed to visitors and other teams' coaches", async (name) => {
    const before = await snapshot(ours);
    as(null);
    await expect(ACTIONS[name]!(ours.teamId, ours)).rejects.toThrow("REDIRECT /sign-in");
    as("outsider");
    await expect(ACTIONS[name]!(ours.teamId, ours)).rejects.toThrow("NOT_FOUND");
    // The trick to catch: naming your own team while pointing at someone else's records.
    await ACTIONS[name]!(theirs.teamId, ours).catch(() => {});
    expect(await snapshot(ours)).toEqual(before);
  });

  it.each(HEAD_ONLY)("%s is only for the head coach", async (name) => {
    as("helper");
    await expect(ACTIONS[name]!(ours.teamId, ours)).rejects.toThrow("NOT_FOUND");
  });

  it("lets assistants coach, but not delete the head coach's check-ins", async () => {
    as("helper");
    expect(await ACTIONS.addPlayer!(ours.teamId, ours)).toHaveProperty("savedAt");
    expect(await ACTIONS.addCheckIn!(ours.teamId, ours)).toHaveProperty("savedAt");
    await ACTIONS.deleteCheckIn!(ours.teamId, ours);
    expect(await db.select().from(s.checkIns).where(eq(s.checkIns.id, ours.checkInId))).toHaveLength(1);
    as("head");
    await ACTIONS.deleteCheckIn!(ours.teamId, ours);
    expect(await db.select().from(s.checkIns).where(eq(s.checkIns.id, ours.checkInId))).toHaveLength(0);
  });

  it("deletes contacts and ratings when a player is removed", async () => {
    as("head");
    await ACTIONS.removePlayer!(ours.teamId, ours);
    expect(await db.select().from(s.contacts).where(eq(s.contacts.playerId, ours.playerId))).toHaveLength(0);
    expect(await db.select().from(s.checkIns).where(eq(s.checkIns.playerId, ours.playerId))).toHaveLength(0);
  });

  it("keeps the head coach on the team", async () => {
    as("head");
    await ACTIONS.leaveTeam!(ours.teamId, ours).catch(() => {});
    await coach.removeCoach(ours.teamId, "head");
    expect(await db.select().from(s.teamMembers).where(eq(s.teamMembers.teamId, ours.teamId))).toHaveLength(2);
  });

  it("only accepts game events from the team's coaches", async () => {
    const send = async (gameId: string) => (await POST(
      new Request("http://localhost/x", { method: "POST", headers: { "content-type": "application/json" }, body: '{"events":[]}' }),
      { params: Promise.resolve({ gameId }) },
    )).status;
    as(null);
    expect(await send(ours.gameId)).toBe(401);
    as("outsider");
    expect(await send(ours.gameId)).toBe(404);
    as("helper");
    expect(await send(ours.gameId)).toBe(200);
  });

  it("checks access on every team page", () => {
    const root = path.join(import.meta.dirname, "teams");
    const pages = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith("page.tsx"));
    expect(pages.length).toBeGreaterThan(10);
    for (const page of pages) expect(readFileSync(path.join(root, page), "utf8"), page).toMatch(/await requireTeam\(/);
  });
});

describe("invites", () => {
  it("work once, for one person", async () => {
    as("head");
    const token = (await coach.inviteCoach(ours.teamId)).split("/").at(-1)!;
    // The head coach checking their own link doesn't use it up.
    await expect(coach.joinTeam(token)).rejects.toThrow(`REDIRECT /teams/${ours.teamId}`);
    as("outsider");
    await expect(coach.joinTeam(token)).rejects.toThrow(`REDIRECT /teams/${ours.teamId}`);
    const members = await db.select().from(s.teamMembers).where(eq(s.teamMembers.teamId, ours.teamId));
    expect(members.find((m) => m.userId === "outsider")?.role).toBe("assistant");
    await db.insert(s.users).values({ id: "late", name: "Late", email: "late@example.com" });
    as("late");
    await expect(coach.joinTeam(token)).rejects.toThrow("REDIRECT /invite/");
  });

  it("stop working after a week or when cancelled, and aren't stored readably", async () => {
    const old = await createInvite(db, ours.teamId, new Date(Date.now() - 8 * 86_400_000));
    as("outsider");
    await expect(coach.joinTeam(old)).rejects.toThrow("REDIRECT /invite/");
    const token = await createInvite(db, ours.teamId);
    expect(JSON.stringify(await db.select().from(s.teamInvites))).not.toContain(token);
    as("head");
    await coach.cancelInvites(ours.teamId);
    as("outsider");
    await expect(coach.joinTeam(token)).rejects.toThrow("REDIRECT /invite/");
  });
});

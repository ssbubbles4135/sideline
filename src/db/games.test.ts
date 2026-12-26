import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import type { EventBody, GameEvent } from "@/lib/game/events";
import { loadEvents, saveEvents, seasonStats } from "./games";
import { openDb, type Db } from "./index";
import { games, players, teams } from "./schema";

const MIN = 60_000;
let db: Db;
beforeAll(async () => { db = await openDb(); }, 30_000);

async function setUp() {
  const settings = { format: "5v5", halfMinutes: 20, subMinutes: 5 } as const;
  const [team] = await db.insert(teams).values({ name: "Rockets", ...settings }).returning();
  const squad = await db.insert(players).values(["Ada", "Ben"].map((name, i) => ({ teamId: team!.id, name, number: i + 1 }))).returning();
  const [game] = await db.insert(games).values({ teamId: team!.id, opponent: "Hawks", ...settings }).returning();
  return { teamId: team!.id, gameId: game!.id, ada: squad[0]!.id, ben: squad[1]!.id };
}

const make = (seq: number, minute: number, body: EventBody): GameEvent => ({
  id: crypto.randomUUID(), seq, at: 1_800_000_000_000 + minute * MIN, body,
});

describe("saving a game", () => {
  it("is safe to send twice or out of order, and totals the season", async () => {
    const { teamId, gameId, ada, ben } = await setUp();
    const events = [
      make(0, 0, { type: "lineup", slots: [ada], bench: [ben] }),
      make(1, 0, { type: "period_start" }),
      make(2, 5, { type: "stat", playerId: ada, kind: "goal" }),
      make(3, 10, { type: "subs", changes: [{ off: ada, on: ben }], planned: true }),
      make(4, 20, { type: "period_end" }),
      make(5, 25, { type: "period_start" }),
      make(6, 45, { type: "period_end" }),
    ];
    await saveEvents(db, gameId, events.slice(3));
    await saveEvents(db, gameId, events.slice(0, 5));
    await saveEvents(db, gameId, events);

    expect(await loadEvents(db, gameId)).toEqual(events);
    const [game] = await db.select().from(games).where(eq(games.id, gameId));
    expect(game).toMatchObject({ status: "finished", us: 1, them: 0 });

    const stats = await seasonStats(db, teamId);
    expect(stats).toMatchObject([
      { name: "Ada", games: 1, goal: 1, playedMs: 10 * MIN },
      { name: "Ben", games: 1, goal: 0, playedMs: 30 * MIN },
    ]);
  });

  it("reports a game that does not exist", async () => {
    expect(await saveEvents(db, crypto.randomUUID(), [])).toBe(false);
  });
});

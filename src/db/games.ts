import { and, asc, eq } from "drizzle-orm";
import { mergeEvents, type GameEvent } from "@/lib/game/events";
import { foldGame, type PlayerLine } from "@/lib/game/state";
import type { Db } from "./index";
import { gameEvents, games, players } from "./schema";

export async function loadEvents(db: Pick<Db, "select">, gameId: string): Promise<GameEvent[]> {
  return db
    .select({ id: gameEvents.id, seq: gameEvents.seq, at: gameEvents.at, body: gameEvents.body })
    .from(gameEvents)
    .where(eq(gameEvents.gameId, gameId))
    .orderBy(asc(gameEvents.seq));
}

/** Save events sent from a device. Returns false if the game does not exist. */
export async function saveEvents(db: Db, gameId: string, events: GameEvent[]): Promise<boolean> {
  return db.transaction(async (tx) => {
    // Lock the game so two requests cannot save an out-of-date score.
    const [game] = await tx.select({ id: games.id }).from(games).where(eq(games.id, gameId)).for("update");
    if (!game) return false;
    if (events.length) {
      await tx.insert(gameEvents).values(events.map((e) => ({ ...e, gameId }))).onConflictDoNothing();
    }
    const state = foldGame(mergeEvents(await loadEvents(tx, gameId), []));
    const status =
      state.phase === "finished" ? "finished" : state.period > 0 ? "in_progress" : "not_started";
    await tx.update(games).set({ status, us: state.us, them: state.them }).where(eq(games.id, gameId));
    return true;
  });
}

export type SeasonLine = PlayerLine & { playerId: string; name: string; number: number | null; games: number };

/** Season totals from finished games. */
export async function seasonStats(db: Db, teamId: string): Promise<SeasonLine[]> {
  const [squad, rows] = await Promise.all([
    db.select().from(players).where(eq(players.teamId, teamId)),
    db
      .select({ gameId: gameEvents.gameId, id: gameEvents.id, seq: gameEvents.seq, at: gameEvents.at, body: gameEvents.body })
      .from(gameEvents)
      .innerJoin(games, eq(games.id, gameEvents.gameId))
      .where(and(eq(games.teamId, teamId), eq(games.status, "finished"))),
  ]);
  const totals = new Map<string, SeasonLine>(
    squad.map((p) => [p.id, { playerId: p.id, name: p.name, number: p.number, games: 0, playedMs: 0, goal: 0, assist: 0, shot: 0, save: 0 }]),
  );
  const byGame = Map.groupBy(rows, (row) => row.gameId);
  for (const events of byGame.values()) {
    for (const [playerId, line] of Object.entries(foldGame(mergeEvents(events, [])).lines)) {
      const total = totals.get(playerId);
      if (!total) continue;
      if (line.playedMs > 0) total.games += 1;
      for (const key of ["playedMs", "goal", "assist", "shot", "save"] as const) total[key] += line[key];
    }
  }
  const archived = new Set(squad.filter((p) => p.archived).map((p) => p.id));
  return [...totals.values()]
    .filter((line) => !archived.has(line.playerId) || line.games > 0)
    .sort((a, b) => (a.number ?? 100) - (b.number ?? 100) || a.name.localeCompare(b.name));
}

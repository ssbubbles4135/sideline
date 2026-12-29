import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GameMode } from "@/components/game/game-mode";
import { getDb } from "@/db";
import { loadEvents } from "@/db/games";
import { games, players, teams } from "@/db/schema";
import { requireCoach } from "@/lib/auth/access";
import { requireUser } from "@/lib/auth/session";
import { mergeEvents } from "@/lib/game/events";
import { foldGame } from "@/lib/game/state";
import { idSchema } from "@/lib/validation";

export const metadata: Metadata = { title: "Game" };

export default async function GamePage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId: given } = await params;
  await requireUser(`/games/${encodeURIComponent(given)}`);
  const gameId = idSchema.safeParse(given);
  if (!gameId.success) notFound();
  const db = await getDb();
  const [row] = await db.select({ game: games, teamName: teams.name }).from(games)
    .innerJoin(teams, eq(teams.id, games.teamId)).where(eq(games.id, gameId.data));
  if (!row) notFound();
  await requireCoach(row.game.teamId);

  const events = mergeEvents(await loadEvents(db, row.game.id), []);
  // Include removed players who took part, so old games still show their names.
  const involved = Object.keys(foldGame(events).lines);
  const squad = await db.select({ id: players.id, name: players.name, number: players.number }).from(players)
    .where(and(eq(players.teamId, row.game.teamId), or(eq(players.archived, false), involved.length ? inArray(players.id, involved) : undefined)))
    .orderBy(sql`${players.number} asc nulls last`, asc(players.name));

  const { id, teamId, opponent, format, halfMinutes, subMinutes } = row.game;
  return (
    <GameMode
      game={{ id, teamId, opponent, format, halfMinutes, subMinutes, teamName: row.teamName }}
      players={squad} initialEvents={events}
    />
  );
}

import { and, asc, eq, gte } from "drizzle-orm";
import Link from "next/link";
import { SnackList } from "@/components/snack-list";
import { getDb } from "@/db";
import { requireTeam } from "@/db/queries";
import { players, scheduleEvents } from "@/db/schema";

async function loadSnacks(teamId: string) {
  const db = await getDb();
  return Promise.all([
    db.select().from(scheduleEvents)
      .where(and(eq(scheduleEvents.teamId, teamId), eq(scheduleEvents.kind, "game"), gte(scheduleEvents.startsAt, new Date())))
      .orderBy(asc(scheduleEvents.startsAt)),
    db.select({ id: players.id, name: players.name }).from(players)
      .where(and(eq(players.teamId, teamId), eq(players.archived, false))).orderBy(asc(players.name)),
  ]);
}

export default async function SnacksPage({ params }: { params: Promise<{ teamId: string }> }) {
  const team = await requireTeam((await params).teamId);
  const [games, squad] = await loadSnacks(team.id);
  return (
    <>
      <h1 className="mb-3 text-2xl font-bold">Snack list</h1>
      {games.length ? (
        <SnackList
          teamId={team.id} players={squad}
          games={games.map((g) => ({ id: g.id, title: g.title, startsAt: g.startsAt.toISOString(), playerId: g.snackPlayerId, note: g.snackNote }))}
        />
      ) : (
        <>
          <p className="text-slate">Snack turns are set for upcoming games, so add your schedule first.</p>
          <Link href={`/teams/${team.id}/schedule`} className="btn btn-primary mt-4">Add schedule</Link>
        </>
      )}
    </>
  );
}

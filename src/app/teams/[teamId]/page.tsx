import { and, asc, count, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { createGame } from "@/app/actions";
import { ActionForm } from "@/components/form";
import { LocalDate } from "@/components/local-date";
import { EventRow } from "@/components/schedule/event-row";
import { getDb } from "@/db";
import { requireTeam } from "@/db/queries";
import { games, players, practices, scheduleEvents } from "@/db/schema";

const STATUS = { not_started: "not started", in_progress: "in progress", finished: "full time" };
/** Keep today's event at the top while it is being played. */
const STILL_ON_MS = 4 * 3_600_000;

async function loadGames(teamId: string) {
  const db = await getDb();
  const [events, all, squad] = await Promise.all([
    db.select({ event: scheduleEvents, snackName: players.name, gameId: games.id, gameStatus: games.status, practiceId: practices.id })
      .from(scheduleEvents)
      .leftJoin(players, eq(players.id, scheduleEvents.snackPlayerId))
      .leftJoin(games, eq(games.eventId, scheduleEvents.id))
      .leftJoin(practices, eq(practices.eventId, scheduleEvents.id))
      .where(eq(scheduleEvents.teamId, teamId)).orderBy(asc(scheduleEvents.startsAt)),
    db.select().from(games).where(eq(games.teamId, teamId)).orderBy(desc(games.createdAt)),
    db.select({ total: count() }).from(players).where(and(eq(players.teamId, teamId), eq(players.archived, false))),
  ]);
  const cutoff = Date.now() - STILL_ON_MS;
  const open = events.filter((e) => e.gameStatus !== "finished");
  return {
    upcoming: open.filter((e) => e.event.startsAt.getTime() >= cutoff),
    past: open.filter((e) => e.event.startsAt.getTime() < cutoff).reverse(),
    all, hasSquad: Boolean(squad[0]?.total),
  };
}

export default async function GamesPage({ params }: { params: Promise<{ teamId: string }> }) {
  const team = await requireTeam((await params).teamId);
  const { upcoming, past, all, hasSquad } = await loadGames(team.id);
  const row = ({ event, snackName, gameId, practiceId }: (typeof upcoming)[number]) => (
    <EventRow
      key={event.id} teamId={team.id} gameId={gameId} practiceId={practiceId} canPlay={hasSquad}
      snack={snackName && [snackName, event.snackNote].filter(Boolean).join(", ")}
      event={{ id: event.id, kind: event.kind, title: event.title, startsAt: event.startsAt.toISOString(), timeTbd: event.timeTbd, location: event.location }}
    />
  );

  return (
    <div className="grid gap-9">
      {!hasSquad && (
        <section>
          <h1 className="text-2xl font-bold">Add your players first</h1>
          <p className="mt-2 text-slate">You need a roster before you can start a game.</p>
          <Link href={`/teams/${team.id}/roster`} className="btn btn-primary mt-5">Add players</Link>
        </section>
      )}
      <section>
        <div className="mb-2 flex items-center justify-between gap-4">
          <h2 className="text-2xl font-bold">Coming up</h2>
          <Link href={`/teams/${team.id}/schedule`} className="btn btn-plain px-3">Add or import</Link>
        </div>
        {upcoming.length
          ? <ul className="divide-y divide-line border-y border-line">{upcoming.map(row)}</ul>
          : <p className="text-slate">Nothing scheduled. Import your league&apos;s calendar or add events one at a time.</p>}
        {past.length > 0 && (
          <details className="mt-2">
            <summary className="btn-text cursor-pointer">Earlier events ({past.length})</summary>
            <ul className="divide-y divide-line border-y border-line">{past.map(row)}</ul>
          </details>
        )}
      </section>
      {hasSquad && (
        <section>
          <h2 className="mb-3 text-xl font-bold">Play a game that isn&apos;t scheduled</h2>
          <ActionForm action={createGame.bind(null, team.id)} submit="Pick lineup" className="grid grid-cols-[1fr_auto] items-end gap-3">
            <label className="field">Opponent<input name="opponent" required maxLength={60} autoComplete="off" /></label>
          </ActionForm>
        </section>
      )}
      {all.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">Results</h2>
          <ul className="divide-y divide-line border-y border-line">
            {all.map((game) => (
              <li key={game.id}>
                <Link href={`/games/${game.id}`} className="flex min-h-16 items-center justify-between gap-4 py-2 hover:text-royal">
                  <span className="min-w-0">
                    <span className="block font-semibold break-words">{game.opponent}</span>
                    <span className="text-sm text-slate"><LocalDate iso={game.createdAt.toISOString()} style="short" />, {STATUS[game.status]}</span>
                  </span>
                  {game.status !== "not_started" && <span className="type-number shrink-0 text-3xl">{game.us}–{game.them}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

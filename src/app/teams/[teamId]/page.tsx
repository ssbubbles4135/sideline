import { and, count, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { createGame } from "@/app/actions";
import { ActionForm } from "@/components/form";
import { getDb } from "@/db";
import { requireTeam } from "@/db/queries";
import { games, players } from "@/db/schema";

const STATUS = { not_started: "Not started", in_progress: "In progress", finished: "Full time" };

export default async function GamesPage({ params }: { params: Promise<{ teamId: string }> }) {
  const team = await requireTeam((await params).teamId);
  const db = await getDb();
  const [all, squad] = await Promise.all([
    db.select().from(games).where(eq(games.teamId, team.id)).orderBy(desc(games.createdAt)),
    db.select({ total: count() }).from(players).where(and(eq(players.teamId, team.id), eq(players.archived, false))),
  ]);

  if (!squad[0]?.total) {
    return (
      <>
        <h1 className="text-2xl font-bold">Add your players first</h1>
        <p className="mt-2 text-slate">You need a roster before you can start a game.</p>
        <Link href={`/teams/${team.id}/roster`} className="btn btn-primary mt-5">Add players</Link>
      </>
    );
  }
  return (
    <div className="grid gap-8">
      <section>
        <h1 className="mb-3 text-2xl font-bold">New game</h1>
        <ActionForm action={createGame.bind(null, team.id)} submit="Pick lineup" className="grid grid-cols-[1fr_auto] items-end gap-3">
          <label className="field">Opponent
            <input name="opponent" required maxLength={60} autoComplete="off" />
          </label>
        </ActionForm>
      </section>
      {all.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">Games</h2>
          <ul className="divide-y divide-line border-y border-line">
            {all.map((game) => (
              <li key={game.id}>
                <Link href={`/games/${game.id}`} className="flex min-h-16 items-center justify-between gap-4 py-2 hover:text-royal">
                  <span className="min-w-0">
                    <span className="block font-semibold break-words">{game.opponent}</span>
                    <span className="text-sm text-slate">
                      {game.createdAt.toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" })}, {STATUS[game.status].toLowerCase()}
                    </span>
                  </span>
                  {game.status !== "not_started" && (
                    <span className="type-number shrink-0 text-3xl">{game.us}–{game.them}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

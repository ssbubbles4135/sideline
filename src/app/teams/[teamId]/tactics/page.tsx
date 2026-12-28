import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { NewBoard } from "@/components/tactics/new-board";
import { getDb } from "@/db";
import { requireTeam } from "@/db/queries";
import { boards } from "@/db/schema";

export default async function TacticsPage({ params }: { params: Promise<{ teamId: string }> }) {
  const team = await requireTeam((await params).teamId);
  const db = await getDb();
  const all = await db.select({ id: boards.id, name: boards.name, format: boards.format, formation: boards.formation })
    .from(boards).where(eq(boards.teamId, team.id)).orderBy(desc(boards.createdAt));
  return (
    <div className="grid gap-9">
      <section>
        <h1 className="mb-3 text-2xl font-bold">New tactic</h1>
        <NewBoard teamId={team.id} teamFormat={team.format} />
      </section>
      {all.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">Your tactics</h2>
          <ul className="divide-y divide-line border-y border-line">
            {all.map((board) => (
              <li key={board.id}>
                <Link href={`/teams/${team.id}/tactics/${board.id}`} className="flex min-h-16 items-center justify-between gap-4 py-2 hover:text-royal">
                  <span className="min-w-0 font-semibold break-words">{board.name}</span>
                  <span className="shrink-0 text-slate">{board.format}, {board.formation}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

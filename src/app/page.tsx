import { asc } from "drizzle-orm";
import Link from "next/link";
import { ActionForm } from "@/components/form";
import { TeamFields } from "@/components/team-fields";
import { getDb } from "@/db";
import { teams } from "@/db/schema";
import { createTeam } from "./actions";

export const dynamic = "force-dynamic";

export default async function Home() {
  const db = await getDb();
  const all = await db.select().from(teams).orderBy(asc(teams.createdAt));
  return (
    <main className="mx-auto grid max-w-xl gap-8 px-4 py-8">
      <header>
        <h1 className="type-wide text-4xl">Sideline</h1>
        <p className="mt-2 text-lg text-slate">Fair minutes, a live score and your notes, in one hand.</p>
      </header>
      {all.length > 0 && (
        <section aria-labelledby="teams">
          <h2 id="teams" className="mb-3 text-xl font-bold">Your teams</h2>
          <ul className="divide-y divide-line border-y border-line">
            {all.map((team) => (
              <li key={team.id}>
                <Link href={`/teams/${team.id}`} className="flex min-h-16 items-center justify-between gap-4 text-lg font-semibold hover:text-royal">
                  {team.name}
                  <span className="type-number text-2xl">{team.format}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="new-team">
        <h2 id="new-team" className="mb-3 text-xl font-bold">{all.length ? "Add another team" : "Set up your team"}</h2>
        <ActionForm action={createTeam} submit="Create team"><TeamFields /></ActionForm>
      </section>
    </main>
  );
}

import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { ActionForm } from "@/components/form";
import { TeamFields } from "@/components/team-fields";
import { getDb } from "@/db";
import { teamMembers, teams } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";
import { createTeam } from "./actions";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await requireUser();
  const db = await getDb();
  const all = await db.select({ id: teams.id, name: teams.name, format: teams.format, role: teamMembers.role }).from(teams)
    .innerJoin(teamMembers, eq(teamMembers.teamId, teams.id)).where(eq(teamMembers.userId, user.id)).orderBy(asc(teams.createdAt));
  return (
    <main className="mx-auto grid max-w-xl gap-8 px-4 py-8">
      <header>
        <div className="flex items-center justify-between gap-4">
          <h1 className="type-wide text-4xl">Sideline</h1>
          <Link href="/account" className="btn-text">Your account</Link>
        </div>
        <p className="mt-2 text-lg text-slate">Hi {user.name}. {all.length ? "Pick a team to get started." : "Set up a team, or open an invite link from another coach."}</p>
      </header>
      {all.length > 0 && (
        <section aria-labelledby="teams">
          <h2 id="teams" className="mb-3 text-xl font-bold">Your teams</h2>
          <ul className="divide-y divide-line border-y border-line">
            {all.map((team) => (
              <li key={team.id}>
                <Link href={`/teams/${team.id}`} className="flex min-h-16 items-center justify-between gap-4 text-lg font-semibold hover:text-royal">
                  <span className="min-w-0 break-words">{team.name}{team.role === "assistant" && <span className="block text-sm font-normal text-slate">Assistant coach</span>}</span>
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

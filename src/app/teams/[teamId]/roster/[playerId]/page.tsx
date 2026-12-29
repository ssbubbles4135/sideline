import { and, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteCheckIn } from "@/app/coach-actions";
import { CheckInForm } from "@/components/check-in-form";
import { ConfirmButton } from "@/components/form";
import { LocalDate } from "@/components/local-date";
import { getDb } from "@/db";
import { requireTeam } from "@/db/queries";
import { checkIns, players, users } from "@/db/schema";
import { firstName } from "@/lib/format";
import { levelName, progress, RATED_SKILLS } from "@/lib/ratings";
import { idSchema } from "@/lib/validation";

export default async function PlayerPage({ params }: { params: Promise<{ teamId: string; playerId: string }> }) {
  const { teamId, playerId } = await params;
  const team = await requireTeam(teamId);
  if (!idSchema.safeParse(playerId).success) notFound();
  const db = await getDb();
  const [player] = await db.select().from(players).where(and(eq(players.id, playerId), eq(players.teamId, team.id), eq(players.archived, false)));
  if (!player) notFound();
  const history = await db.select({ id: checkIns.id, scores: checkIns.scores, note: checkIns.note, createdAt: checkIns.createdAt, authorId: checkIns.authorId, author: users.name })
    .from(checkIns).leftJoin(users, eq(users.id, checkIns.authorId)).where(eq(checkIns.playerId, player.id)).orderBy(desc(checkIns.createdAt));
  const now = progress(history);

  return (
    <div className="grid gap-9">
      <section>
        <Link href={`/teams/${team.id}/roster`} className="btn-text">Roster</Link>
        <h1 className="text-2xl font-bold break-words">{player.name}</h1>
        <p className="text-slate">Only this team&apos;s coaches can see this page.</p>
        {now.length > 0 && (
          <dl className="mt-4 divide-y divide-line border-y border-line">
            {now.map((skill) => (
              <div key={skill.key} className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="font-semibold">{skill.label}</dt>
                <dd className="text-right">
                  {levelName(skill.now)}
                  {skill.before !== null && skill.before !== skill.now && (
                    <span className="block text-sm text-slate">{skill.now > skill.before ? "Up" : "Down"} from {levelName(skill.before)}</span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>
      <section>
        <h2 className="mb-1 text-xl font-bold">New check-in</h2>
        <p className="mb-4 text-slate">Rate what you&apos;ve seen lately and skip the rest.</p>
        <CheckInForm teamId={team.id} playerId={player.id} />
      </section>
      {history.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">{firstName(player.name)}&apos;s check-ins</h2>
          <ul className="divide-y divide-line border-y border-line">
            {history.map((entry) => (
              <li key={entry.id} className="py-3">
                <p className="font-semibold"><LocalDate iso={entry.createdAt.toISOString()} style="short" /><span className="font-normal text-slate">, {entry.author ?? "Former coach"}</span></p>
                <p>{RATED_SKILLS.filter((s) => entry.scores[s.key] !== undefined).map((s) => `${s.label}: ${levelName(entry.scores[s.key]!)}`).join(", ")}</p>
                {entry.note && <p className="mt-1 max-w-prose break-words whitespace-pre-wrap text-slate">{entry.note}</p>}
                {(team.role === "head" || entry.authorId === team.userId) && <ConfirmButton label="Delete" confirm="Delete check-in" action={deleteCheckIn.bind(null, team.id, entry.id)} />}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

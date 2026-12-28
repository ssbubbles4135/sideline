import { and, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { LocalDate } from "@/components/local-date";
import { NewPractice } from "@/components/practice/new-practice";
import { getDb } from "@/db";
import { requireTeam } from "@/db/queries";
import { practices, scheduleEvents } from "@/db/schema";
import { totalMinutes } from "@/lib/practice/plan";
import { idSchema } from "@/lib/validation";

type Props = { params: Promise<{ teamId: string }>; searchParams: Promise<{ event?: string | string[] }> };

export default async function PracticesPage({ params, searchParams }: Props) {
  const team = await requireTeam((await params).teamId);
  const eventId = idSchema.safeParse((await searchParams).event);
  const db = await getDb();
  const [plans, [event]] = await Promise.all([
    db.select({ practice: practices, startsAt: scheduleEvents.startsAt }).from(practices)
      .leftJoin(scheduleEvents, eq(scheduleEvents.id, practices.eventId))
      .where(eq(practices.teamId, team.id)).orderBy(desc(practices.createdAt)),
    eventId.success
      ? db.select().from(scheduleEvents).where(and(eq(scheduleEvents.id, eventId.data), eq(scheduleEvents.teamId, team.id)))
      : [],
  ]);
  return (
    <div className="grid gap-9">
      <section>
        <h1 className="text-2xl font-bold">Plan a practice</h1>
        <p className="mt-1 mb-4 text-slate">
          {event ? <>For {event.title} on <LocalDate iso={event.startsAt.toISOString()} style="short" />. </> : null}
          You&apos;ll get a warm-up, drills and a game to adjust.
        </p>
        <NewPractice key={event?.id} teamId={team.id} eventId={event?.id ?? null} name={event?.title ?? ""} />
      </section>
      {plans.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">Your plans</h2>
          <ul className="divide-y divide-line border-y border-line">
            {plans.map(({ practice, startsAt }) => (
              <li key={practice.id}>
                <Link href={`/teams/${team.id}/practice/${practice.id}`} className="flex min-h-16 items-center justify-between gap-4 py-2 hover:text-royal">
                  <span className="min-w-0">
                    <span className="block font-semibold break-words">{practice.name}</span>
                    {startsAt && <span className="text-sm text-slate"><LocalDate iso={startsAt.toISOString()} style="short" /></span>}
                  </span>
                  <span className="type-number shrink-0 text-2xl">{totalMinutes(practice.blocks)} min</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

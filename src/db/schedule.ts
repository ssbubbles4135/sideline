import { and, asc, eq, sql } from "drizzle-orm";
import type { ScheduleItem } from "@/lib/schedule/types";
import { fillSnackRota } from "@/lib/snacks";
import type { Db } from "./index";
import { players, scheduleEvents } from "./schema";

/** Add new events and update ones imported before. Snack bookings are left alone. */
export async function importItems(db: Db, teamId: string, items: ScheduleItem[]): Promise<{ added: number; updated: number }> {
  const byKey = new Map(items.map((item) => [item.importKey, item]));
  if (byKey.size === 0) return { added: 0, updated: 0 };
  return db.transaction(async (tx) => {
    const existing = await tx.select({ key: scheduleEvents.importKey }).from(scheduleEvents).where(eq(scheduleEvents.teamId, teamId));
    const known = new Set(existing.map((e) => e.key));
    await tx.insert(scheduleEvents)
      .values([...byKey.values()].map((item) => ({ ...item, teamId, startsAt: new Date(item.startsAt) })))
      .onConflictDoUpdate({
        target: [scheduleEvents.teamId, scheduleEvents.importKey],
        set: {
          kind: sql`excluded.kind`, title: sql`excluded.title`, startsAt: sql`excluded.starts_at`,
          timeTbd: sql`excluded.time_tbd`, location: sql`excluded.location`,
        },
      });
    const updated = [...byKey.keys()].filter((key) => known.has(key)).length;
    return { added: byKey.size - updated, updated };
  });
}

/** Book a family for every upcoming game that has none. Returns how many were filled. */
export async function fillSnacks(db: Db, teamId: string, now = new Date()): Promise<number> {
  return db.transaction(async (tx) => {
    const games = await tx.select().from(scheduleEvents)
      .where(and(eq(scheduleEvents.teamId, teamId), eq(scheduleEvents.kind, "game"))).orderBy(asc(scheduleEvents.startsAt));
    const roster = await tx.select({ id: players.id }).from(players)
      .where(and(eq(players.teamId, teamId), eq(players.archived, false))).orderBy(asc(players.name));
    // Past games count toward fairness only if someone was booked.
    const slots = games.filter((g) => g.startsAt >= now || g.snackPlayerId).map((g) => ({ eventId: g.id, playerId: g.snackPlayerId }));
    const filled = fillSnackRota(slots, roster.map((p) => p.id));
    for (const { eventId, playerId } of filled) {
      await tx.update(scheduleEvents).set({ snackPlayerId: playerId }).where(eq(scheduleEvents.id, eventId));
    }
    return filled.length;
  });
}

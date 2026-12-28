import { asc, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import type { ScheduleItem } from "@/lib/schedule/types";
import { openDb, type Db } from "./index";
import { fillSnacks, importItems } from "./schedule";
import { players, scheduleEvents, teams } from "./schema";

let db: Db;
beforeAll(async () => { db = await openDb(); }, 30_000);

const item = (n: number, change: Partial<ScheduleItem> = {}): ScheduleItem => ({
  importKey: `k${n}`, kind: "game", title: `Team ${n}`, startsAt: `2027-03-0${n}T15:00:00.000Z`, timeTbd: false, location: "", ...change,
});

describe("schedule", () => {
  it("updates on a second import, keeps snack bookings, and shares snack turns", async () => {
    const [team] = await db.insert(teams).values({ name: "Rockets", format: "5v5", halfMinutes: 20, subMinutes: 5 }).returning();
    const [other] = await db.insert(teams).values({ name: "Comets", format: "5v5", halfMinutes: 20, subMinutes: 5 }).returning();
    await db.insert(players).values(["Ada", "Ben"].map((name) => ({ teamId: team!.id, name })));

    expect(await importItems(db, team!.id, [item(1), item(2), item(3), item(4, { kind: "practice" }), item(3)])).toEqual({ added: 4, updated: 0 });
    expect(await importItems(db, other!.id, [item(1)])).toEqual({ added: 1, updated: 0 });

    // Game 1 is already in the past and nobody was booked, so it is left empty.
    expect(await fillSnacks(db, team!.id, new Date("2027-03-02T00:00:00Z"))).toBe(2);
    const events = () => db.select().from(scheduleEvents).where(eq(scheduleEvents.teamId, team!.id)).orderBy(asc(scheduleEvents.importKey));
    const before = await events();
    expect(before.map((e) => Boolean(e.snackPlayerId))).toEqual([false, true, true, false]);
    expect(before[1]!.snackPlayerId).not.toBe(before[2]!.snackPlayerId);

    expect(await importItems(db, team!.id, [item(2, { startsAt: "2027-03-02T18:30:00.000Z", location: "Field 9" }), item(5)])).toEqual({ added: 1, updated: 1 });
    const after = await events();
    expect(after).toHaveLength(5);
    expect(after[1]).toMatchObject({ location: "Field 9", snackPlayerId: before[1]!.snackPlayerId });
    expect(after[1]!.startsAt.toISOString()).toBe("2027-03-02T18:30:00.000Z");
  });
});

import { describe, expect, it } from "vitest";
import { fillSnackRota } from "./snacks";

const slots = (...ids: (string | null)[]) => ids.map((playerId, i) => ({ eventId: `g${i}`, playerId }));

describe("snack list", () => {
  it("shares turns evenly and keeps existing bookings", () => {
    const filled = fillSnackRota(slots(null, "b", null, null, null, null), ["a", "b", "c"]);
    const total: Record<string, number> = { b: 1 };
    for (const { playerId } of filled) total[playerId] = (total[playerId] ?? 0) + 1;
    expect(total).toEqual({ a: 2, b: 2, c: 2 });
    expect(filled.some((f) => f.eventId === "g1")).toBe(false);
  });
  it("counts a later booking, so that family is not asked early as well", () => {
    expect(fillSnackRota(slots(null, "a"), ["a", "b"])).toEqual([{ eventId: "g0", playerId: "b" }]);
  });
  it("ignores bookings by players who have left, and an empty roster", () => {
    expect(fillSnackRota(slots("gone", null), ["a"])).toEqual([{ eventId: "g1", playerId: "a" }]);
    expect(fillSnackRota(slots(null), [])).toEqual([]);
  });
});

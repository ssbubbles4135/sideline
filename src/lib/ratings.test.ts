import { describe, expect, it } from "vitest";
import { progress, scoresSchema } from "./ratings";

describe("ratings", () => {
  it("compares each skill with the last time it was rated", () => {
    expect(progress([{ scores: { passing: 3 } }, { scores: { effort: 4 } }, { scores: { passing: 2, effort: 4 } }])).toEqual([
      { key: "passing", label: "Passing", now: 3, before: 2 },
      { key: "effort", label: "Effort", now: 4, before: 4 },
    ]);
    expect(progress([])).toEqual([]);
  });
  it("accepts skipped skills and rejects made-up levels", () => {
    expect(scoresSchema.parse({ passing: "2", effort: "" })).toEqual({ passing: 2 });
    expect(scoresSchema.safeParse({ passing: "9" }).success).toBe(false);
  });
});

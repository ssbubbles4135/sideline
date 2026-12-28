import { describe, expect, it } from "vitest";
import { DRILLS, FOCUSES } from "./drills";
import { blocksSchema, buildPlan, elapsedMs, moveRun, pauseRun, resumeRun, startRun, totalMinutes } from "./plan";

let n = 0;
const newId = () => `b${n++}`;

describe("practice plans", () => {
  it("always adds up to the time available", () => {
    for (const focus of FOCUSES) {
      for (let minutes = 20; minutes <= 150; minutes += 5) {
        const plan = buildPlan(focus, minutes, newId);
        expect(totalMinutes(plan), `${focus} ${minutes}`).toBe(minutes);
        expect(blocksSchema.safeParse(plan).success).toBe(true);
        expect(plan.some((b) => DRILLS.some((d) => d.name === b.title && d.skill === focus))).toBe(true);
      }
    }
  });
  it("has unique drill ids", () => expect(new Set(DRILLS.map((d) => d.id)).size).toBe(DRILLS.length));
});

describe("practice timer", () => {
  it("pauses, resumes and moves on", () => {
    let run = startRun(1000);
    expect(elapsedMs(run, 4000)).toBe(3000);
    run = pauseRun(run, 4000);
    expect(elapsedMs(run, 99_000)).toBe(3000);
    expect(elapsedMs(moveRun(run, 1, 99_000), 120_000)).toBe(0);
    run = resumeRun(run, 100_000);
    expect(elapsedMs(run, 101_000)).toBe(4000);
    expect(moveRun(run, 1, 101_000)).toEqual({ index: 1, bankedMs: 0, startedAt: 101_000 });
  });
});

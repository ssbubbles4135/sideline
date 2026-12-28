import { describe, expect, it } from "vitest";
import { mergeEvents, type EventBody, type GameEvent } from "./events";
import { FORMATIONS, FORMATS, playersOnField, spots } from "./formats";
import { foldGame, undoTarget } from "./state";
import { nextWindow, suggestChanges } from "./substitutions";

const MIN = 60_000;
const T0 = 1_800_000_000_000;

/** Builds an event log with a controllable clock. */
function log() {
  const events: GameEvent[] = [];
  let now = T0;
  return {
    events,
    get now() { return now; },
    wait(ms: number) { now += ms; return this; },
    add(body: EventBody) {
      events.push({ id: crypto.randomUUID(), seq: events.length, at: now, body });
      return this;
    },
    state() { return foldGame(events, now); },
  };
}

const squad = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

function kickOff(onField: number, total: number) {
  const players = squad(total);
  const slots = Array.from({ length: onField }, (_, i) => players[i] ?? null);
  return log().add({ type: "lineup", slots, bench: players.slice(onField) }).add({ type: "period_start" });
}

describe("formats", () => {
  it.each(FORMATS)("%s has one spot per player", (format) => {
    expect(spots(format)).toHaveLength(Number(format.split("v")[0]));
    expect(playersOnField(format)).toBe(spots(format).length);
    for (const formation of FORMATIONS[format]) expect(spots(format, formation), formation).toHaveLength(playersOnField(format));
  });
});

describe("clock and minutes", () => {
  it("counts time only while the clock is running", () => {
    const g = kickOff(5, 6).wait(3 * MIN).add({ type: "pause" }).wait(10 * MIN).add({ type: "resume" }).wait(2 * MIN);
    expect(g.state().clockMs).toBe(5 * MIN);
    expect(g.state().lines.p1!.playedMs).toBe(5 * MIN);
    expect(g.state().lines.p5!.playedMs).toBe(0);
  });

  it("restarts the clock each half, keeps minutes, and finishes after two", () => {
    const g = kickOff(5, 5).wait(20 * MIN).add({ type: "period_end" });
    expect(g.state().phase).toBe("break");
    g.wait(5 * MIN).add({ type: "period_start" }).wait(4 * MIN);
    expect(g.state()).toMatchObject({ phase: "running", period: 2, clockMs: 4 * MIN });
    expect(g.state().lines.p1!.playedMs).toBe(24 * MIN);
    g.add({ type: "period_end" }).wait(MIN);
    expect(g.state().phase).toBe("finished");
    expect(g.state().lines.p1!.playedMs).toBe(24 * MIN);
  });

  it("never counts time twice if the device clock jumps back", () => {
    const g = kickOff(5, 5).wait(5 * MIN).add({ type: "opponent_goal" }).wait(-2 * MIN).add({ type: "opponent_goal" }).wait(3 * MIN);
    expect(g.state().clockMs).toBe(6 * MIN);
  });
});

describe("changes during a game", () => {
  it("puts the substitute in the same position", () => {
    const g = kickOff(5, 6).add({ type: "subs", changes: [{ off: "p2", on: "p5" }], planned: false });
    expect(g.state().slots).toEqual(["p0", "p1", "p5", "p3", "p4"]);
    expect(g.state().bench).toEqual(["p2"]);
  });

  it("changes goalkeeper by swapping positions", () => {
    const g = kickOff(5, 5).add({ type: "swap", a: "p0", b: "p3" });
    expect(g.state().slots).toEqual(["p3", "p1", "p2", "p0", "p4"]);
  });

  it("leaves a gap when a player is hurt, and suggests filling it first", () => {
    const g = kickOff(5, 7).wait(MIN).add({ type: "leave", playerId: "p2" });
    expect(g.state().slots[2]).toBeNull();
    expect(suggestChanges(g.state())[0]).toEqual({ off: null, on: "p5" });
  });

  it("ignores a change that no longer makes sense", () => {
    const g = kickOff(5, 6).add({ type: "subs", changes: [{ off: "p5", on: "p1" }], planned: false });
    expect(g.state().slots).toEqual(squad(5));
  });
});

describe("undo", () => {
  it("recalculates minutes as if a mistaken change never happened", () => {
    const g = kickOff(5, 6).wait(MIN).add({ type: "subs", changes: [{ off: "p1", on: "p5" }], planned: true }).wait(MIN);
    g.add({ type: "undo", targetId: undoTarget(g.events, g.now)!.id });
    expect(g.state().lines.p1!.playedMs).toBe(2 * MIN);
    expect(g.state().lines.p5!.playedMs).toBe(0);
  });

  it("removes a goal from the score and the player", () => {
    const g = kickOff(5, 5).add({ type: "stat", playerId: "p4", kind: "goal" });
    expect(g.state().us).toBe(1);
    g.add({ type: "undo", targetId: undoTarget(g.events, g.now)!.id });
    expect(g.state().us).toBe(0);
    expect(g.state().lines.p4!.goal).toBe(0);
  });

  it("only undoes ending a half straight away", () => {
    const g = kickOff(5, 5).wait(MIN).add({ type: "period_end" });
    expect(undoTarget(g.events, g.now + MIN)?.body.type).toBe("period_end");
    expect(undoTarget(g.events, g.now + 10 * MIN)).toBeUndefined();
  });
});

describe("substitution planner", () => {
  it("keeps outfield minutes within one interval for every format and squad size", () => {
    const interval = 5;
    for (const format of FORMATS) {
      const size = playersOnField(format);
      for (let total = size; total <= size * 2 + 3; total++) {
        const g = kickOff(size, total);
        for (let half = 0; half < 2; half++) {
          if (half > 0) {
            const changes = suggestChanges(g.state());
            if (changes.length) g.add({ type: "subs", changes, planned: true });
            g.add({ type: "period_start" });
          }
          for (let window = 0; window < 5; window++) {
            g.wait(interval * MIN);
            const minutes = squad(total).slice(1).map((p) => g.state().lines[p]!.playedMs);
            const gap = Math.max(...minutes) - Math.min(...minutes);
            expect(gap, `${format} with ${total}`).toBeLessThanOrEqual(interval * MIN);
            if (window < 4) {
              const changes = suggestChanges(g.state());
              if (changes.length) g.add({ type: "subs", changes, planned: true });
            }
          }
          g.add({ type: "period_end" });
        }
        expect(g.state().phase).toBe("finished");
        expect(g.state().slots[0]).toBe("p0");
      }
    }
  });

  it("suggests nothing without a bench or a real difference in minutes", () => {
    expect(suggestChanges(kickOff(5, 5).wait(9 * MIN).state())).toEqual([]);
    expect(suggestChanges(kickOff(5, 7).wait(20_000).state())).toEqual([]);
  });

  it("previews the changes that will be suggested when the window opens", () => {
    const g = kickOff(5, 7).wait(2 * MIN);
    const preview = suggestChanges(g.state(), 3 * MIN);
    expect(preview).toHaveLength(2);
    expect(suggestChanges(g.wait(3 * MIN).state())).toEqual(preview);
  });

  it("counts down to each change and restarts after a planned one", () => {
    const config = { halfMinutes: 20, subMinutes: 5 };
    const g = kickOff(5, 6).wait(4 * MIN);
    expect(nextWindow(g.state(), config)).toEqual({ due: false, remainingMs: MIN });
    g.wait(MIN);
    expect(nextWindow(g.state(), config)?.due).toBe(true);
    g.add({ type: "subs", changes: suggestChanges(g.state()), planned: true });
    expect(nextWindow(g.state(), config)).toEqual({ due: false, remainingMs: 5 * MIN });
    g.wait(10 * MIN).add({ type: "skip_subs" });
    expect(nextWindow(g.state(), config)).toBeNull();
  });
});

describe("syncing", () => {
  it("merges device and server events without duplicates, in order", () => {
    const { events } = kickOff(5, 5).add({ type: "opponent_goal" });
    expect(mergeEvents(events.slice(1), [...events].reverse())).toEqual(events);
  });
});

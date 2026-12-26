import type { Change } from "./events";
import type { GameConfig, GameState } from "./state";

/** Ignore differences too small to be worth a substitution. */
const MIN_GAP_MS = 60_000;


/**
 * Suggest who should come on and off.
 *
 * Greedy rule: whoever has played least goes on next, replacing whoever has
 * played most. With changes made on every interval, no two outfield players can
 * end up more than one interval apart. (If the gap is at most I before a
 * window, only the least-played gain I, so the gap is at most I after it.)
 *
 * The goalkeeper (slot 0) stays in goal until the coach changes them.
 *
 * `aheadMs` looks forward to an upcoming window, so substitutes can get ready.
 */
export function suggestChanges(state: GameState, aheadMs = 0): Change[] {
  const played = (playerId: string) =>
    (state.lines[playerId]?.playedMs ?? 0) + (state.slots.includes(playerId) ? aheadMs : 0);
  const bench = [...state.bench].sort((a, b) => played(a) - played(b));
  const changes: Change[] = [];

  // Fill empty places first, so the team is never short while someone can play.
  for (const slot of state.slots) {
    if (slot !== null) continue;
    const on = bench.shift();
    if (!on) return changes;
    changes.push({ off: null, on });
  }

  const outfield = state.slots
    .slice(1)
    .filter((p): p is string => p !== null)
    .sort((a, b) => played(b) - played(a));

  for (const off of outfield) {
    const on = bench[0];
    if (!on || played(off) - played(on) < MIN_GAP_MS) break;
    changes.push({ off, on });
    bench.shift();
  }
  return changes;
}

export type Countdown = { due: boolean; remainingMs: number } | null;

/** Time until the next planned change, or null when none is left in this half. */
export function nextWindow(state: GameState, config: GameConfig): Countdown {
  if (state.phase === "break") return { due: true, remainingMs: 0 };
  if (state.phase !== "running" && state.phase !== "paused") return null;
  const at = state.lastWindowMs + config.subMinutes * 60_000;
  // A change in the final minute of a half is better made at the break.
  if (at > config.halfMinutes * 60_000 - MIN_GAP_MS) return null;
  const remainingMs = Math.max(0, at - state.clockMs);
  return { due: remainingMs === 0, remainingMs };
}

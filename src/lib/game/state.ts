import type { GameEvent, StatKind } from "./events";

export const PERIODS = 2;
const CLOCK_UNDO_LIMIT_MS = 2 * 60_000;

export type GameConfig = { halfMinutes: number; subMinutes: number };
export type Phase = "setup" | "ready" | "running" | "paused" | "break" | "finished";
export type PlayerLine = Record<StatKind, number> & { playedMs: number };

export type GameState = {
  phase: Phase;
  period: number;
  /** Time played in the current half. */
  clockMs: number;
  /** Clock reading when the last planned change was made or skipped. */
  lastWindowMs: number;
  slots: (string | null)[];
  bench: string[];
  /** Players who left the game, for example through injury. */
  out: string[];
  us: number;
  them: number;
  lines: Record<string, PlayerLine>;
};

const emptyLine = (): PlayerLine => ({ playedMs: 0, goal: 0, assist: 0, shot: 0, save: 0 });

function initialState(): GameState {
  return {
    phase: "setup", period: 0, clockMs: 0, lastWindowMs: 0,
    slots: [], bench: [], out: [], us: 0, them: 0, lines: {},
  };
}

function lineFor(state: GameState, playerId: string): PlayerLine {
  return (state.lines[playerId] ??= emptyLine());
}

function advance(state: GameState, ms: number) {
  if (state.phase !== "running" || ms <= 0) return;
  state.clockMs += ms;
  for (const playerId of state.slots) if (playerId) lineFor(state, playerId).playedMs += ms;
}

function apply(state: GameState, { body }: GameEvent) {
  switch (body.type) {
    case "lineup":
      if (state.phase !== "setup" && state.phase !== "ready") return;
      state.slots = [...body.slots];
      state.bench = [...body.bench];
      state.lines = {};
      for (const playerId of [...body.slots, ...body.bench]) if (playerId) lineFor(state, playerId);
      state.phase = "ready";
      return;
    case "period_start":
      if (state.phase !== "ready" && state.phase !== "break") return;
      state.period += 1;
      state.clockMs = 0;
      state.lastWindowMs = 0;
      state.phase = "running";
      return;
    case "pause":
      if (state.phase === "running") state.phase = "paused";
      return;
    case "resume":
      if (state.phase === "paused") state.phase = "running";
      return;
    case "period_end":
      if (state.phase !== "running" && state.phase !== "paused") return;
      state.phase = state.period >= PERIODS ? "finished" : "break";
      return;
    case "subs":
      for (const { off, on } of body.changes) {
        const slot = state.slots.indexOf(off);
        if (slot === -1 || !state.bench.includes(on)) continue;
        state.slots[slot] = on;
        state.bench = state.bench.filter((p) => p !== on);
        if (off) state.bench.push(off);
      }
      if (body.planned) state.lastWindowMs = state.clockMs;
      return;
    case "skip_subs":
      state.lastWindowMs = state.clockMs;
      return;
    case "swap": {
      const a = state.slots.indexOf(body.a);
      const b = state.slots.indexOf(body.b);
      if (a === -1 || b === -1) return;
      state.slots[a] = body.b;
      state.slots[b] = body.a;
      return;
    }
    case "leave":
      if (state.out.includes(body.playerId)) return;
      state.slots = state.slots.map((p) => (p === body.playerId ? null : p));
      state.bench = state.bench.filter((p) => p !== body.playerId);
      state.out.push(body.playerId);
      return;
    case "arrive":
      if (state.slots.includes(body.playerId) || state.bench.includes(body.playerId)) return;
      state.out = state.out.filter((p) => p !== body.playerId);
      state.bench.push(body.playerId);
      lineFor(state, body.playerId);
      return;
    case "stat":
      lineFor(state, body.playerId)[body.kind] += 1;
      if (body.kind === "goal") state.us += 1;
      return;
    case "opponent_goal":
      state.them += 1;
      return;
    case "undo":
      return;
  }
}

function liveEvents(events: GameEvent[]): GameEvent[] {
  const undone = new Set(events.flatMap((e) => (e.body.type === "undo" ? [e.body.targetId] : [])));
  return events.filter((e) => e.body.type !== "undo" && !undone.has(e.id));
}

/** Work out the whole game from its events. `now` keeps a running clock moving. */
export function foldGame(events: GameEvent[], now?: number): GameState {
  const state = initialState();
  let last: number | undefined;
  for (const event of liveEvents(events)) {
    if (last !== undefined) advance(state, event.at - last);
    // A device clock that jumps backwards must not count the same time twice.
    last = Math.max(last ?? event.at, event.at);
    apply(state, event);
  }
  if (now !== undefined && last !== undefined) advance(state, now - last);
  return state;
}

/** The event that Undo would remove, if any. */
export function undoTarget(events: GameEvent[], now: number): GameEvent | undefined {
  const live = liveEvents(events);
  for (let i = live.length - 1; i >= 0; i--) {
    const event = live[i]!;
    switch (event.body.type) {
      case "subs": case "skip_subs": case "swap": case "leave": case "arrive": case "stat": case "opponent_goal":
        return event;
      case "pause": case "period_end":
        // Undoing these restarts the clock as if it never stopped, so only a
        // recent mis-tap can be undone.
        if (i === live.length - 1 && now - event.at <= CLOCK_UNDO_LIMIT_MS) return event;
        break;
      default:
        break;
    }
  }
  return undefined;
}

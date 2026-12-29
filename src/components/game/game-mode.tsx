"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { deleteGame } from "@/app/actions";
import { ConfirmButton } from "@/components/form";
import { useNow, useOfflineCopy, useWakeLock } from "@/components/hooks";
import { StatsTable } from "@/components/stats-table";
import { clock, firstName } from "@/lib/format";
import { STAT_KINDS, type EventBody, type GameEvent, type StatKind } from "@/lib/game/events";
import { foldGame, undoTarget, type GameState } from "@/lib/game/state";
import { GameStore, type SyncStatus } from "@/lib/game/store";
import { LineupPicker } from "./lineup";
import { Bench, Pitch } from "./pitch";
import { SubBoard } from "./sub-board";
import type { GameInfo, Squad, SquadPlayer } from "./types";

const SYNC: Record<SyncStatus, string> = {
  saved: "Saved", saving: "Saving", offline: "Offline, saved on this device", missing: "This game was deleted",
  "signed-out": "Not saved online. Sign in again.",
};
const STAT_LABEL: Record<StatKind, string> = { goal: "Goal", assist: "Assist", shot: "Miss", save: "Save" };

export function GameMode({ game, players, initialEvents }: { game: GameInfo; players: SquadPlayer[]; initialEvents: GameEvent[] }) {
  const [store] = useState(() => new GameStore(game.id, initialEvents));
  const { events, sync } = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const [squad] = useState<Squad>(() => new Map(players.map((p) => [p.id, p])));

  const phase = foldGame(events).phase;
  const now = useNow(phase !== "setup" && phase !== "ready");
  const state = foldGame(events, now);
  useWakeLock(phase === "running");
  useOfflineCopy(`/games/${game.id}`);

  const picking = phase === "setup" || phase === "ready";
  const target = now === undefined || picking ? undefined : undoTarget(events, now);
  const undo = target && (
    <button type="button" className="btn-text justify-self-center" onClick={() => store.add({ type: "undo", targetId: target.id })}>
      Undo {phase === "finished" && target.body.type === "period_end" ? "end of game" : describe(target, squad)}
    </button>
  );
  return (
    <>
      <Scoreboard game={game} state={state} sync={sync} started={!picking} />
      <main className="mx-auto grid max-w-xl gap-5 px-4 py-5">
        {picking ? <LineupPicker game={game} squad={squad} add={store.add} />
          : phase === "finished" ? <Summary game={game} state={state} squad={squad} undo={undo} />
          : <Live game={game} state={state} squad={squad} add={store.add} undo={undo} />}
        {(picking || phase === "finished") && (
          <div className="justify-self-center">
            <ConfirmButton label="Delete game" confirm="Delete game for good" action={deleteGame.bind(null, game.teamId, game.id)} />
          </div>
        )}
      </main>
    </>
  );
}

function describe({ body }: GameEvent, squad: Squad): string {
  const name = (id: string) => firstName(squad.get(id)?.name ?? "player");
  switch (body.type) {
    case "stat": return `${body.kind === "shot" ? "miss" : body.kind} by ${name(body.playerId)}`;
    case "opponent_goal": return "their goal";
    case "subs": return body.changes.length === 1 ? `${name(body.changes[0]!.on)} coming on` : `${body.changes.length} changes`;
    case "skip_subs": return "skipped change";
    case "swap": return `swap of ${name(body.a)} and ${name(body.b)}`;
    case "leave": return `${name(body.playerId)} leaving`;
    case "arrive": return `${name(body.playerId)} joining`;
    case "pause": return "pause";
    case "period_end": return "end of half";
    default: return "last action";
  }
}

function Scoreboard({ game, state, sync, started }: { game: GameInfo; state: GameState; sync: SyncStatus; started: boolean }) {
  const live = state.phase === "running" || state.phase === "paused";
  const half = state.period === 1 ? "1st half" : "2nd half";
  const label = state.phase === "finished" ? "Full time" : state.phase === "break" ? "Half time" : state.phase === "paused" ? `${half}, paused` : half;
  const over = live && state.clockMs >= game.halfMinutes * 60_000;
  return (
    <header className={`bg-ink text-white ${started ? "sticky top-0 z-10" : ""}`}>
      <div className="mx-auto max-w-xl px-4 pb-3">
        <div className="flex items-center justify-between gap-4 text-sm font-semibold">
          <Link href={`/teams/${game.teamId}`} className="inline-flex min-h-11 items-center text-white/85 hover:text-white focus-visible:outline-bib">All games</Link>
          {started && <span role="status" className={sync === "saved" || sync === "saving" ? "text-white/85" : "text-bib"}>{SYNC[sync]}</span>}
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <p className="type-wide line-clamp-2 text-lg leading-tight break-words">{game.teamName}</p>
          {started
            ? <p className="type-number text-5xl leading-none"><span className="sr-only">Score </span>{state.us}–{state.them}</p>
            : <p className="text-white/85">against</p>}
          <p className="type-wide line-clamp-2 text-right text-lg leading-tight break-words">{game.opponent}</p>
        </div>
        {started && (
          <p className="mt-1.5 flex items-baseline justify-center gap-2 font-semibold">
            {label}
            {live && <span role="timer" className={`type-number text-2xl leading-none ${over ? "text-bib" : ""}`}>{clock(state.clockMs)}</span>}
            {over && <span className="text-bib">Half is up</span>}
          </p>
        )}
      </div>
    </header>
  );
}

function Live({ game, state, squad, add, undo }: { game: GameInfo; state: GameState; squad: Squad; add: (body: EventBody) => void; undo: React.ReactNode }) {
  const [selected, setSelected] = useState<string | null>(null);
  const minutes = (id: string) => state.lines[id]?.playedMs ?? 0;
  const onField = (id: string) => state.slots.includes(id);
  const absent = [...squad.keys()].filter((id) => !onField(id) && !state.bench.includes(id));
  const paused = state.phase === "paused";
  const player = selected ? squad.get(selected) : undefined;

  function send(body: EventBody) {
    add(body);
    setSelected(null);
  }

  function tap(playerId: string | null) {
    if (selected === playerId) return setSelected(null);
    if (!selected) return setSelected(playerId);
    if (playerId === null) {
      if (!onField(selected)) send({ type: "subs", changes: [{ off: null, on: selected }], planned: false });
    } else if (onField(selected) && onField(playerId)) send({ type: "swap", a: selected, b: playerId });
    else if (onField(selected)) send({ type: "subs", changes: [{ off: selected, on: playerId }], planned: false });
    else if (onField(playerId)) send({ type: "subs", changes: [{ off: playerId, on: selected }], planned: false });
    else setSelected(playerId);
  }

  return (
    <>
      {state.phase === "break" ? (
        <button type="button" className="btn btn-primary min-h-14 text-lg" onClick={() => send({ type: "period_start" })}>Start second half</button>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <button type="button" className={`btn px-2 ${paused ? "btn-primary" : "btn-plain"}`} onClick={() => send({ type: paused ? "resume" : "pause" })}>{paused ? "Resume" : "Pause"}</button>
          <button type="button" className="btn btn-plain px-2" onClick={() => send({ type: "period_end" })}>{state.period === 1 ? "End half" : "End game"}</button>
          <button type="button" className="btn btn-plain px-2" onClick={() => send({ type: "opponent_goal" })}>Their goal</button>
        </div>
      )}

      {undo}
      <SubBoard state={state} config={game} squad={squad} add={send} />
      <Pitch format={game.format} slots={state.slots} squad={squad} minutes={minutes} selected={selected} onTap={tap} />
      <Bench title="Bench" playerIds={state.bench} squad={squad} minutes={minutes} selected={selected} onTap={tap} />
      <Bench title="Not playing (tap to add to the bench)" playerIds={absent} squad={squad} selected={null} onTap={(playerId) => send({ type: "arrive", playerId })} />

      {player ? (
        <section aria-label={player.name} className="sticky bottom-0 -mx-4 border-t-2 border-ink bg-white px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <p>
              <span className="text-lg font-bold">{player.name}</span>
              <span className="block text-sm text-slate">{onField(player.id) ? "Tap another player to swap or sub." : "Tap who they should replace."}</span>
            </p>
            <span className="flex shrink-0 gap-4">
              <button type="button" className="btn-text" onClick={() => send({ type: "leave", playerId: player.id })}>Can&apos;t play on</button>
              <button type="button" className="btn-text" onClick={() => setSelected(null)}>Cancel</button>
            </span>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-2 empty:hidden">
            {onField(player.id) && STAT_KINDS.map((kind) => (
              <button key={kind} type="button" className={`btn px-1 ${kind === "goal" ? "btn-primary" : "btn-plain"}`} onClick={() => send({ type: "stat", playerId: player.id, kind })}>
                {STAT_LABEL[kind]}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <p className="text-slate">Tap a player to record a stat, swap positions or make a change.</p>
      )}
    </>
  );
}

function Summary({ game, state, squad, undo }: { game: GameInfo; state: GameState; squad: Squad; undo: React.ReactNode }) {
  const rows = Object.entries(state.lines)
    .map(([playerId, line]) => ({ ...line, playerId, name: squad.get(playerId)?.name ?? "Unknown", number: squad.get(playerId)?.number ?? null }))
    .sort((a, b) => (a.number ?? 100) - (b.number ?? 100));
  return (
    <>
      <h1 className="text-2xl font-bold">Game summary</h1>
      <StatsTable rows={rows} caption={`Player stats against ${game.opponent}`} />
      <Link href={`/teams/${game.teamId}/stats`} className="btn btn-primary">See season stats</Link>
      {undo}
    </>
  );
}

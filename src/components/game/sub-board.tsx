"use client";

import { useEffect } from "react";
import { countdown, firstName } from "@/lib/format";
import type { Change, EventBody } from "@/lib/game/events";
import type { GameConfig, GameState } from "@/lib/game/state";
import { nextWindow, suggestChanges } from "@/lib/game/substitutions";
import type { Squad } from "./types";

/** Styled after the board an official holds up: red number off, green number on. */
export function SubBoard({ state, config, squad, add }: {
  state: GameState; config: GameConfig; squad: Squad; add: (body: EventBody) => void;
}) {
  const next = nextWindow(state, config);
  const changes = next ? suggestChanges(state, next.remainingMs) : [];
  const atBreak = state.phase === "break";
  const alert = Boolean(next?.due && changes.length && !atBreak);

  useEffect(() => {
    if (alert) navigator.vibrate?.([200, 100, 200]);
  }, [alert]);

  if (!next || changes.length === 0) {
    const message = !state.bench.length ? "No substitutes available."
      : next ? "Minutes are even, so no changes are needed." : "No more planned changes this half.";
    return <p className="font-semibold text-slate">{message}</p>;
  }
  return (
    <section aria-label="Planned changes" className={`overflow-hidden rounded-md bg-ink text-white ${alert ? "board-due" : ""}`}>
      <h2 className={`flex items-baseline justify-between px-4 py-2.5 text-lg font-bold ${alert ? "bg-bib text-ink" : ""}`}>
        <span aria-live="polite">{atBreak ? "Changes for the second half" : alert ? "Time to change" : "Next change"}</span>
        {!atBreak && !alert && <span className="type-number text-2xl leading-none">{countdown(next.remainingMs)}</span>}
      </h2>
      <ul className="divide-y divide-white/20 px-4">
        {changes.map((change) => <Row key={change.on} change={change} squad={squad} />)}
      </ul>
      <div className="flex gap-2 p-4 pt-3">
        <button type="button" className="btn flex-1 bg-white text-ink focus-visible:outline-bib" onClick={() => add({ type: "subs", changes, planned: true })}>
          {changes.length === 1 ? "Make 1 change" : `Make ${changes.length} changes`}{alert || atBreak ? "" : " now"}
        </button>
        {alert && <button type="button" className="btn border border-white/50 focus-visible:outline-bib" onClick={() => add({ type: "skip_subs" })}>Skip</button>}
      </div>
    </section>
  );
}

function Row({ change, squad }: { change: Change; squad: Squad }) {
  const off = change.off ? squad.get(change.off) : undefined;
  const on = squad.get(change.on);
  return (
    <li className="grid grid-cols-2 items-center gap-4 py-1.5">
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="type-number w-9 shrink-0 text-right text-4xl text-board-off">{off?.number ?? "–"}</span>
        <span className="min-w-0 truncate font-semibold"><span className="sr-only">Off: </span>{off ? firstName(off.name) : "Empty place"}</span>
      </span>
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="type-number w-9 shrink-0 text-right text-4xl text-board-on">{on?.number ?? "–"}</span>
        <span className="min-w-0 truncate font-semibold"><span className="sr-only">On: </span>{firstName(on?.name ?? "Unknown")}</span>
      </span>
    </li>
  );
}

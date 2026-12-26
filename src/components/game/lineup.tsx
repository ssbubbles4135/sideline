"use client";

import { useState } from "react";
import type { EventBody } from "@/lib/game/events";
import { playersOnField, shape } from "@/lib/game/formats";
import { autoLineup, exchange, include, moveTo, withdraw, type Lineup } from "@/lib/game/lineup";
import { Bench, Pitch } from "./pitch";
import type { GameInfo, Squad } from "./types";

export function LineupPicker({ game, squad, add }: { game: GameInfo; squad: Squad; add: (body: EventBody) => void }) {
  const size = playersOnField(game.format);
  const [lineup, setLineup] = useState(() => autoLineup([...squad.keys()], size));
  const [selected, setSelected] = useState<string | null>(null);
  const { slots, bench } = lineup;
  const away = [...squad.keys()].filter((id) => !slots.includes(id) && !bench.includes(id));
  const starters = slots.filter(Boolean).length;
  const chosen = selected ? squad.get(selected) : undefined;

  function change(next: Lineup) {
    setLineup(next);
    setSelected(null);
  }

  function tap(playerId: string | null, slot?: number) {
    if (selected === playerId) return setSelected(null);
    if (!selected) return setSelected(playerId);
    if (playerId === null) return slot === undefined ? undefined : change(moveTo(lineup, selected, slot));
    // Exchanging two substitutes does nothing, so treat it as a new choice.
    if (bench.includes(selected) && bench.includes(playerId)) return setSelected(playerId);
    change(exchange(lineup, selected, playerId));
  }

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-2xl font-bold">Starting lineup</h1>
        <p className="text-slate" aria-live="polite">
          {chosen ? `Tap where ${chosen.name} should play.` : `${game.format}, ${shape(game.format)}. Tap two players to swap them.`}
        </p>
      </div>
      <Pitch format={game.format} slots={slots} squad={squad} selected={selected} onTap={tap} />
      <Bench title="Bench" playerIds={bench} squad={squad} selected={selected} onTap={(id) => tap(id)} />
      <Bench title="Not here today (tap to add)" playerIds={away} squad={squad} selected={null} onTap={(id) => change(include(lineup, id))} />
      {starters < size && <p className="font-semibold">You&apos;ll start with {starters} of {size} players.</p>}
      {chosen ? (
        <div className="sticky bottom-0 -mx-4 grid grid-cols-2 gap-2 border-t-2 border-ink bg-white px-4 py-3">
          <button type="button" className="btn btn-plain" onClick={() => setSelected(null)}>Cancel</button>
          <button type="button" className="btn btn-plain" onClick={() => change(withdraw(lineup, chosen.id))}>Not here today</button>
        </div>
      ) : (
        <button
          type="button" className="btn btn-primary min-h-14 text-lg" disabled={starters === 0}
          onClick={() => { add({ type: "lineup", slots, bench }); add({ type: "period_start" }); }}
        >
          Kick off
        </button>
      )}
    </div>
  );
}

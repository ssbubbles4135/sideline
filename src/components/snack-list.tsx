"use client";

import { useState, useTransition } from "react";
import { assignSnack, fillSnackList } from "@/app/planning-actions";
import { useAutosave } from "./hooks";
import { LocalDate } from "./local-date";
import { SaveNote } from "./save-status";

export type SnackGame = { id: string; title: string; startsAt: string; playerId: string | null; note: string };
type Player = { id: string; name: string };

function SnackRow({ teamId, game, players }: { teamId: string; game: SnackGame; players: Player[] }) {
  const [turn, setTurn] = useState({ playerId: game.playerId ?? "", note: game.note });
  const status = useAutosave(turn, (value) => assignSnack(teamId, game.id, value));
  return (
    <li className="py-3">
      <p className="mb-2 font-semibold">{game.title} <span className="font-normal text-slate"><LocalDate iso={game.startsAt} style="short" /></span></p>
      <div className="grid grid-cols-2 gap-3">
        <label className="field">Family
          <select value={turn.playerId} onChange={(e) => setTurn({ ...turn, playerId: e.target.value })}>
            <option value="">Nobody yet</option>
            {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="field">Bringing
          <input value={turn.note} maxLength={120} autoComplete="off" onChange={(e) => setTurn({ ...turn, note: e.target.value })} />
        </label>
      </div>
      {status === "failed" && <SaveNote status={status} />}
    </li>
  );
}

export function SnackList({ teamId, games, players }: { teamId: string; games: SnackGame[]; players: Player[] }) {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  // Rows keep their own edits, so start them again after filling in the gaps.
  const [round, setRound] = useState(0);
  const empty = games.filter((g) => !g.playerId).length;

  async function copy() {
    const names = new Map(players.map((p) => [p.id, p.name]));
    const lines = games.map((g) => {
      const day = new Date(g.startsAt).toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" });
      const who = g.playerId ? `${names.get(g.playerId) ?? "Open"}${g.note ? ` (${g.note})` : ""}` : "Open";
      return `${day}, ${g.title}: ${who}`;
    });
    try {
      await navigator.clipboard.writeText(`Snack list\n${lines.join("\n")}`);
      setMessage("Copied. Paste it into your team chat.");
    } catch {
      setMessage("Couldn't copy. Your browser blocked it.");
    }
  }
  return (
    <>
      <div className="mb-4 grid gap-2 sm:flex">
        {empty > 0 && players.length > 0 && (
          <button type="button" className="btn btn-primary" disabled={pending} onClick={() => startTransition(async () => { await fillSnackList(teamId); startTransition(() => setRound((n) => n + 1)); })}>
            Share out {empty} open {empty === 1 ? "game" : "games"}
          </button>
        )}
        <button type="button" className="btn btn-plain" onClick={copy}>Copy list for parents</button>
      </div>
      <p aria-live="polite" className="mb-2 font-semibold empty:hidden">{message}</p>
      <ul className="divide-y divide-line border-y border-line">
        {games.map((game) => <SnackRow key={`${game.id}|${round}`} teamId={teamId} game={game} players={players} />)}
      </ul>
    </>
  );
}

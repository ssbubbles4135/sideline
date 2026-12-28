"use client";

import { useRef, useState } from "react";
import { deleteBoard, saveBoard } from "@/app/planning-actions";
import { ConfirmButton } from "@/components/form";
import { useAutosave } from "@/components/hooks";
import { SaveNote } from "@/components/save-status";
import { SHIRT_PATH } from "@/components/shirt";
import { firstName } from "@/lib/format";
import { uuid } from "@/lib/id";
import { BOARD, clampPoint, simplify, type Board, type Line, type Point, type Token } from "@/lib/tactics/board";

type Player = { id: string; name: string; number: number | null };
type Doc = { name: string; data: Board };
type Tool = "move" | Line["kind"];
type Drag = { id: string; from: Point; at: Point };

const TOOLS: [Tool, string][] = [["move", "Move"], ["pass", "Draw pass"], ["run", "Draw run"]];
const STEP: Record<string, Point> = { ArrowUp: { x: 0, y: -2 }, ArrowDown: { x: 0, y: 2 }, ArrowLeft: { x: -2, y: 0 }, ArrowRight: { x: 2, y: 0 } };

export function TacticsBoard({ teamId, boardId, initial, players }: { teamId: string; boardId: string; initial: Doc; players: Player[] }) {
  const [doc, setDoc] = useState(initial);
  const [past, setPast] = useState<Board[]>([]);
  const [tool, setTool] = useState<Tool>("move");
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [stroke, setStroke] = useState<Point[] | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const { tokens, lines } = doc.data;
  const problem = doc.name.trim() ? undefined : "Give this tactic a name to save it.";
  const status = useAutosave(doc, (value) => saveBoard(teamId, boardId, value), !problem);

  function change(data: Board) {
    setPast([...past.slice(-49), doc.data]);
    setDoc({ ...doc, data });
  }
  const setToken = (id: string, update: Partial<Token>) => change({ lines, tokens: tokens.map((t) => (t.id === id ? { ...t, ...update } : t)) });

  function pointAt(event: React.PointerEvent): Point {
    const box = svg.current!.getBoundingClientRect();
    return clampPoint({ x: ((event.clientX - box.left) / box.width) * BOARD.width, y: ((event.clientY - box.top) / box.height) * BOARD.height });
  }

  function add(kind: Token["kind"]) {
    // Offset each new item a little so they don't land on top of each other.
    const nudge = (tokens.length % 5) * 6 - 12;
    const token: Token = { id: uuid(), kind, playerId: null, keeper: false, x: 50 + nudge, y: 62.5 };
    change({ lines, tokens: [...tokens, token] });
    setTool("move");
    setSelected(token.id);
  }

  function remove(id: string) {
    change({ tokens: tokens.filter((t) => t.id !== id), lines: lines.filter((l) => l.id !== id) });
    setSelected(null);
  }

  /** Give a shirt to a player. If someone else on the board has them, the two trade. */
  function assign(token: Token, playerId: string | null) {
    change({ lines, tokens: tokens.map((t) => (t.id === token.id ? { ...t, playerId } : playerId && t.playerId === playerId ? { ...t, playerId: token.playerId } : t)) });
  }

  function finishStroke() {
    if (stroke && tool !== "move") {
      const points = simplify(tool === "pass" ? [stroke[0]!, stroke.at(-1)!] : stroke);
      const [a, b] = [points[0], points.at(-1)];
      // Ignore taps: a line needs some length to mean anything.
      if (a && b && points.length > 1 && lines.length < 60) change({ tokens, lines: [...lines, { id: uuid(), kind: tool, points }] });
    }
    setStroke(null);
  }

  const chosenToken = tokens.find((t) => t.id === selected);
  const chosenLine = lines.find((l) => l.id === selected);
  // Draw opponents first, so our names are never covered.
  const drawOrder = [...tokens].sort((a, b) => Number(b.kind === "them") - Number(a.kind === "them"));
  const preview: Line | null = stroke && tool !== "move" && stroke.length > 1
    ? { id: "preview", kind: tool, points: tool === "pass" ? [stroke[0]!, stroke.at(-1)!] : stroke } : null;

  return (
    <div className="grid gap-4">
      <div className="grid gap-1.5">
        <label className="field">Tactic name
          <input value={doc.name} maxLength={60} autoComplete="off" onChange={(e) => setDoc({ ...doc, name: e.target.value })} />
        </label>
        <SaveNote status={status} problem={problem} />
      </div>

      <fieldset className="grid grid-cols-3 overflow-hidden rounded-lg border border-slate/60 bg-white">
        <legend className="sr-only">Tool</legend>
        {TOOLS.map(([value, label]) => (
          <label key={value} className="grid min-h-12 cursor-pointer place-items-center border-l border-line font-semibold first:border-l-0 has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-bib">
            <input type="radio" name="tool" value={value} checked={tool === value} onChange={() => { setTool(value); setSelected(null); }} className="sr-only" />
            {label}
          </label>
        ))}
      </fieldset>

      <div className="pitch overflow-hidden rounded-md">
        <svg
          ref={svg} viewBox={`0 0 ${BOARD.width} ${BOARD.height}`} className="block w-full select-none" role="group" aria-label="Tactics board"
          style={{ touchAction: tool === "move" ? "auto" : "none" }}
          onPointerDown={(event) => {
            if (tool === "move") return setSelected(null);
            event.currentTarget.setPointerCapture(event.pointerId);
            setStroke([pointAt(event)]);
          }}
          onPointerMove={(event) => { if (!stroke) return; const point = pointAt(event); setStroke((s) => s && [...s, point]); }}
          onPointerUp={finishStroke} onPointerCancel={() => setStroke(null)}
        >
          <defs>
            {(["pass", "run"] as const).map((kind) => (
              <marker key={kind} id={`arrow-${kind}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto">
                <path d="M0 0 10 5 0 10Z" fill={kind === "pass" ? "#fff" : "#ffd131"} />
              </marker>
            ))}
          </defs>
          <g fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth=".6">
            <rect x="2.5" y="2.5" width="95" height="120" />
            <path d="M2.5 62.5h95M25 122.5v-19h50v19M38 122.5v-7h24v7M25 2.5v19h50v-19M38 2.5v7h24v-7" />
            <circle cx="50" cy="62.5" r="12" />
          </g>

          {[...lines, ...(preview ? [preview] : [])].map((line) => {
            const points = line.points.map((p) => `${p.x},${p.y}`).join(" ");
            return (
              <g
                key={line.id} style={{ pointerEvents: tool === "move" ? "auto" : "none" }}
                role="button" tabIndex={tool === "move" ? 0 : -1} aria-label={line.kind === "pass" ? "Pass" : "Run"} className="cursor-pointer outline-none"
                onFocus={() => setSelected(line.id)} onPointerDown={(event) => { event.stopPropagation(); setSelected(line.id); }}
                onKeyDown={(event) => { if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); remove(line.id); } }}
              >
                <polyline points={points} fill="none" stroke={line.id === selected ? "#14213d" : "transparent"} strokeOpacity=".7" strokeWidth={line.id === selected ? 3.5 : 7} strokeLinecap="round" strokeLinejoin="round" />
                <polyline
                  points={points} fill="none" stroke={line.kind === "pass" ? "#fff" : "#ffd131"} strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round"
                  strokeDasharray={line.kind === "run" ? "2.6 2.4" : undefined} markerEnd={`url(#arrow-${line.kind})`}
                />
              </g>
            );
          })}

          {drawOrder.map((token) => {
            const player = players.find((p) => p.id === token.playerId);
            const { x, y } = drag?.id === token.id ? drag.at : token;
            return (
              <g
                key={token.id} transform={`translate(${x} ${y})`} role="button" tabIndex={tool === "move" ? 0 : -1} aria-label={tokenName(token, player)}
                className="cursor-grab outline-none" style={{ touchAction: "none", pointerEvents: tool === "move" ? "auto" : "none" }}
                onFocus={() => setSelected(token.id)}
                onPointerDown={(event) => {
                  event.stopPropagation();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  setSelected(token.id);
                  setDrag({ id: token.id, from: pointAt(event), at: { x: token.x, y: token.y } });
                }}
                onPointerMove={(event) => {
                  if (drag?.id !== token.id) return;
                  const point = pointAt(event);
                  setDrag({ ...drag, at: clampPoint({ x: token.x + point.x - drag.from.x, y: token.y + point.y - drag.from.y }) });
                }}
                onPointerUp={() => {
                  if (drag?.id === token.id && (drag.at.x !== token.x || drag.at.y !== token.y)) setToken(token.id, drag.at);
                  setDrag(null);
                }}
                onPointerCancel={() => setDrag(null)}
                onKeyDown={(event) => {
                  const step = STEP[event.key];
                  if (step) { event.preventDefault(); setToken(token.id, clampPoint({ x: token.x + step.x, y: token.y + step.y })); }
                  if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); remove(token.id); }
                }}
              >
                <circle r="6.5" fill={token.id === selected ? "#14213d" : "transparent"} />
                <TokenShape token={token} player={player} />
              </g>
            );
          })}
        </svg>
      </div>

      {chosenToken || chosenLine ? (
        <div className="grid grid-cols-[1fr_auto] items-end gap-3">
          {chosenToken?.kind === "us" ? (
            <label className="field">Who is this?
              <select value={players.some((p) => p.id === chosenToken.playerId) ? chosenToken.playerId! : ""} onChange={(e) => assign(chosenToken, e.target.value || null)}>
                <option value="">Any player</option>
                {players.map((p) => <option key={p.id} value={p.id}>{p.number === null ? p.name : `${p.number} ${p.name}`}</option>)}
              </select>
            </label>
          ) : <p className="flex min-h-12 items-center font-semibold">{chosenToken ? tokenName(chosenToken) : chosenLine!.kind === "pass" ? "Pass" : "Run"} selected</p>}
          <button type="button" className="btn btn-plain" onClick={() => remove(selected!)}>Remove</button>
        </div>
      ) : (
        <p className="flex min-h-12 items-center text-slate">
          {tool === "move" ? "Drag anything to move it. Tap to choose a player or remove." : tool === "pass" ? "Drag from the passer to where the ball goes." : "Draw the path a player runs."}
        </p>
      )}

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {([["us", "Teammate"], ["them", "Opponent"], ["ball", "Ball"], ["cone", "Cone"]] as const).map(([kind, label]) => (
          <button key={kind} type="button" className="btn btn-plain px-2" disabled={tokens.length >= 60} onClick={() => add(kind)}><span aria-hidden="true">+&nbsp;</span>{label}</button>
        ))}
        <button type="button" className="btn btn-plain px-2" disabled={lines.length === 0} onClick={() => { change({ tokens, lines: [] }); setSelected(null); }}>Clear lines</button>
        <button type="button" className="btn btn-plain px-2" disabled={past.length === 0} onClick={() => { setDoc({ ...doc, data: past.at(-1)! }); setPast(past.slice(0, -1)); setSelected(null); }}>Undo</button>
      </div>
      <div className="justify-self-center">
        <ConfirmButton label="Delete tactic" confirm="Delete tactic for good" action={deleteBoard.bind(null, teamId, boardId)} />
      </div>
    </div>
  );
}

function tokenName(token: Token, player?: Player): string {
  if (player) return player.name;
  if (token.kind === "ball") return "Ball";
  if (token.kind === "cone") return "Cone";
  const role = token.keeper ? "goalkeeper" : "player";
  return token.kind === "them" ? `Opposing ${role}` : `Our ${role}`;
}

function TokenShape({ token, player }: { token: Token; player?: Player }) {
  if (token.kind === "ball") return <><circle r="2.3" fill="#fff" stroke="#14213d" strokeWidth=".7" /><circle r=".8" fill="#14213d" /></>;
  if (token.kind === "cone") return <path d="M0-3.2 3 2.6H-3Z" fill="#ff8a1f" stroke="#fff" strokeWidth=".5" strokeLinejoin="round" />;
  const ours = token.kind === "us";
  const fill = !ours ? "#b91c28" : token.keeper ? "#ffd131" : "#2340c7";
  return (
    <>
      <path d={SHIRT_PATH} transform="scale(.2) translate(-24 -22)" fill={fill} stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" />
      {player && (
        <>
          <text y="2" textAnchor="middle" fontSize="4.6" fill={token.keeper ? "#14213d" : "#fff"} className="type-number">{player.number}</text>
          <text y="8" textAnchor="middle" fontSize="3.4" fontWeight="600" fill="#fff" stroke="#14213d" strokeWidth=".7" paintOrder="stroke">{firstName(player.name)}</text>
        </>
      )}
    </>
  );
}

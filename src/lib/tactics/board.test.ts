import { describe, expect, it } from "vitest";
import { FORMATIONS, FORMATS, playersOnField } from "@/lib/game/formats";
import { boardSchema, newBoardSchema, MIN_GAP, PLAYS, simplify, startBoard } from "./board";

let n = 0;
const newId = () => `t${n++}`;

describe("tactics boards", () => {
  it("builds a valid board for every format, formation and play", () => {
    for (const format of FORMATS) for (const formation of FORMATIONS[format]) for (const play of PLAYS) {
      const board = startBoard(format, formation, play, ["a", "b"], newId);
      const label = `${format} ${formation} ${play}`;
      expect(boardSchema.safeParse(board).success, label).toBe(true);
      expect(board.tokens.filter((t) => t.kind === "us"), label).toHaveLength(playersOnField(format));
      expect(board.tokens.filter((t) => t.kind === "ball")).toHaveLength(1);
      expect(board.lines.length > 0, label).toBe(play !== "Blank formation");
      expect(board.tokens.filter((t) => t.playerId).map((t) => t.playerId)).toEqual(["a", "b"]);
      const shirts = board.tokens.filter((t) => t.kind !== "ball");
      for (const a of shirts) for (const b of shirts) {
        if (a === b) continue;
        expect(Math.hypot(a.x - b.x, a.y - b.y), `${label} at ${a.x},${a.y}`).toBeGreaterThanOrEqual(MIN_GAP - 0.1);
      }
      const ids = [...board.tokens, ...board.lines].map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
  it("keeps drawn lines small, inside the pitch and true to their ends", () => {
    const points = Array.from({ length: 2000 }, (_, i) => ({ x: i / 10 - 10, y: (i * 7) % 125 }));
    const line = simplify(points);
    expect(line.length).toBeLessThanOrEqual(200);
    expect(line[0]!.x).toBe(0);
    expect(line.at(-1)!.x).toBe(100);
    expect(simplify([{ x: 5, y: 5 }, { x: 5.2, y: 5 }])).toHaveLength(1);
  });
  it("rejects a formation from another format", () => {
    expect(newBoardSchema.safeParse({ name: "A", format: "5v5", formation: "4-3-3", play: "Press high" }).success).toBe(false);
  });
});

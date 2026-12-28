import { z } from "zod";
import { FORMATIONS, FORMATS, shape, spots, type Format } from "@/lib/game/formats";

/** Board coordinates: 0 to 100 across, 0 to 125 up the pitch, own goal at the bottom. */
export const BOARD = { width: 100, height: 125 };

const id = z.string().min(1).max(64);
const pointSchema = z.object({ x: z.number().min(0).max(BOARD.width), y: z.number().min(0).max(BOARD.height) });
export type Point = z.infer<typeof pointSchema>;

export const TOKEN_KINDS = ["us", "them", "ball", "cone"] as const;
const tokenSchema = pointSchema.extend({
  id, kind: z.enum(TOKEN_KINDS),
  /** Only for our players: who this is, or null for a blank shirt. */
  playerId: id.nullable(),
  keeper: z.boolean(),
});
export type Token = z.infer<typeof tokenSchema>;

const lineSchema = z.object({ id, kind: z.enum(["pass", "run"]), points: z.array(pointSchema).min(2).max(200) });
export type Line = z.infer<typeof lineSchema>;

export const boardSchema = z.object({ tokens: z.array(tokenSchema).max(60), lines: z.array(lineSchema).max(60) });
export type Board = z.infer<typeof boardSchema>;

export const PLAYS = ["Blank formation", "Play out from the back", "Press high", "Counter-attack"] as const;
export type Play = (typeof PLAYS)[number];

export const newBoardSchema = z.object({
  name: z.string().trim().min(1, "Enter a name for this tactic.").max(60),
  format: z.enum(FORMATS),
  formation: z.string(),
  play: z.enum(PLAYS),
}).refine((b) => FORMATIONS[b.format].includes(b.formation), { message: "Choose a formation for this format.", path: ["formation"] });

export const clampPoint = ({ x, y }: Point): Point => ({
  x: Math.round(Math.min(BOARD.width, Math.max(0, x)) * 10) / 10,
  y: Math.round(Math.min(BOARD.height, Math.max(0, y)) * 10) / 10,
});

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Drop points that are very close together, so a drawn run stays small and smooth. */
export function simplify(points: Point[], gap = 2): Point[] {
  const kept: Point[] = [];
  points.forEach((point, i) => {
    const previous = kept.at(-1);
    if (!previous || distance(previous, point) >= gap) kept.push(clampPoint(point));
    else if (i === points.length - 1 && kept.length > 1) kept[kept.length - 1] = clampPoint(point);
  });
  const step = Math.ceil(kept.length / 199);
  return step <= 1 ? kept : kept.filter((_, i) => i % step === 0 || i === kept.length - 1);
}

/** Closest two shirts can be while both stay readable. */
export const MIN_GAP = 11;

/** Find the nearest free place to `wanted`, looking further out each time. */
function freePlace(wanted: Point, taken: Point[]): Point {
  for (let radius = 0; radius <= 40; radius += 2) {
    for (let turn = 0; turn < 16; turn++) {
      const angle = (turn * Math.PI) / 8;
      const point = clampPoint({ x: wanted.x + radius * Math.cos(angle), y: wanted.y + radius * Math.sin(angle) });
      const inside = point.x >= 6 && point.x <= 94 && point.y >= 8 && point.y <= 116;
      if (inside && taken.every((other) => distance(point, other) >= MIN_GAP)) return point;
    }
  }
  return clampPoint(wanted);
}

/** Stop an arrow just before a player, so its head isn't hidden under the shirt. */
function shortOf(from: Point, to: Point, by = 8): Point {
  const length = distance(from, to);
  const share = length <= by * 1.5 ? 0.6 : (length - by) / length;
  return clampPoint({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share });
}

/** How far up the pitch each team's outfield players start, from attack to defence. */
const BANDS: Record<Play, { us: [number, number]; them: [number, number] }> = {
  "Blank formation": { us: [16, 84], them: [0, 0] },
  "Play out from the back": { us: [28, 88], them: [94, 32] },
  "Press high": { us: [42, 80], them: [88, 24] },
  "Counter-attack": { us: [44, 94], them: [94, 36] },
};
/** `spots` places outfield players between 13 (attack) and 67 (defence). */
const inBand = (y: number, [attack, defence]: [number, number]) => attack + ((y - 13) / 54) * (defence - attack);

/** A starting board. `playerIds` fill our shirts in roster order. */
export function startBoard(format: Format, formation: string, play: Play, playerIds: string[], newId: () => string): Board {
  const band = BANDS[play];
  const us: Token[] = spots(format, formation).map((spot, i) => ({
    id: newId(), kind: "us", playerId: playerIds[i] ?? null, keeper: i === 0,
    ...clampPoint({ x: spot.x, y: i === 0 ? spot.y * 1.25 : inBand(spot.y, band.us) }),
  }));
  if (play === "Blank formation") return { tokens: [...us, ball(newId, { x: 50, y: 62.5 })], lines: [] };

  const taken: Point[] = [...us];
  const them = spots(format, shape(format)).map((spot, i): Token => {
    const y = i === 0 ? 10 : inBand(spot.y, band.them);
    const place = freePlace({ x: 100 - spot.x, y }, taken);
    taken.push(place);
    return { id: newId(), kind: "them", playerId: null, keeper: i === 0, ...place };
  });
  const [keeper, ...outfield] = us as [Token, ...Token[]];
  const line = (kind: Line["kind"], from: Point, to: Point): Line =>
    ({ id: newId(), kind, points: [clampPoint(from), clampPoint(to)] });
  const nearest = (from: Point, options: Token[]) => options.reduce((a, b) => (distance(from, b) < distance(from, a) ? b : a));
  const byDepth = [...outfield].sort((a, b) => b.y - a.y);
  const back = byDepth.filter((t) => t.y === byDepth[0]!.y);
  const front = outfield.filter((t) => t.y === byDepth.at(-1)!.y);
  const middle = outfield.filter((t) => !back.includes(t) && !front.includes(t));

  if (play === "Play out from the back") {
    const first = back[0]!;
    const next = nearest(first, middle.length ? middle : front);
    const wide = back.at(-1)!;
    return {
      tokens: [...us, ...them, ball(newId, { x: keeper.x + 6, y: keeper.y - 3 })],
      lines: [line("pass", keeper, shortOf(keeper, first)), line("pass", first, shortOf(first, next)), ...(wide === first ? [] : [line("run", wide, { x: wide.x, y: wide.y - 22 })])],
    };
  }
  if (play === "Press high") {
    const [theirKeeper, ...theirs] = them as [Token, ...Token[]];
    const deepest = Math.min(...theirs.map((t) => t.y));
    const theirBack = theirs.filter((t) => t.y === deepest);
    const target = theirBack[0]!;
    const pressers = [...front, ...middle].sort((a, b) => distance(a, target) - distance(b, target)).slice(0, 3);
    return {
      tokens: [...us, ...them, ball(newId, { x: target.x + 5, y: target.y + 4 })],
      lines: pressers.map((t, i) => line("run", t, i === 0 ? shortOf(t, target) : i === 1 ? shortOf(t, nearest(t, [...theirBack.slice(1), theirKeeper])) : { x: t.x, y: t.y - 14 })),
    };
  }
  const winner = nearest({ x: 50, y: 80 }, middle.length ? middle : back);
  const runner = nearest(winner, front);
  return {
    tokens: [...us, ...them, ball(newId, { x: winner.x + 5, y: winner.y - 4 })],
    lines: [line("pass", winner, { x: runner.x, y: runner.y - 14 }), line("run", runner, { x: runner.x < 50 ? 30 : 62, y: 18 }), ...(middle[0] && middle[0] !== winner ? [line("run", middle[0], { x: middle[0].x, y: middle[0].y - 28 })] : [])],
  };
}

const ball = (newId: () => string, at: Point): Token => ({ id: newId(), kind: "ball", playerId: null, keeper: false, ...clampPoint(at) });

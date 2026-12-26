import { z } from "zod";

/**
 * A game is stored as an append-only list of events. Minutes, score and stats
 * are never saved directly: they are always worked out from this list, so they
 * cannot disagree with each other, and undo is just another event.
 */
const id = z.string().min(1).max(64);

export const STAT_KINDS = ["goal", "assist", "shot", "save"] as const;
export type StatKind = (typeof STAT_KINDS)[number];

const changeSchema = z.object({ off: id.nullable(), on: id });
export type Change = z.infer<typeof changeSchema>;

export const eventBodySchema = z.discriminatedUnion("type", [
  /** Starters by field slot (slot 0 is the goalkeeper) plus everyone on the bench. */
  z.object({ type: z.literal("lineup"), slots: z.array(id.nullable()).min(1).max(11), bench: z.array(id).max(40) }),
  z.object({ type: z.literal("period_start") }),
  z.object({ type: z.literal("pause") }),
  z.object({ type: z.literal("resume") }),
  z.object({ type: z.literal("period_end") }),
  /** `planned` changes restart the substitution countdown; one-off changes do not. */
  z.object({ type: z.literal("subs"), changes: z.array(changeSchema).min(1).max(11), planned: z.boolean() }),
  z.object({ type: z.literal("skip_subs") }),
  z.object({ type: z.literal("swap"), a: id, b: id }),
  z.object({ type: z.literal("leave"), playerId: id }),
  z.object({ type: z.literal("arrive"), playerId: id }),
  z.object({ type: z.literal("stat"), playerId: id, kind: z.enum(STAT_KINDS) }),
  z.object({ type: z.literal("opponent_goal") }),
  z.object({ type: z.literal("undo"), targetId: id }),
]);
export type EventBody = z.infer<typeof eventBodySchema>;

export const gameEventSchema = z.object({
  id: z.uuid(),
  seq: z.number().int().nonnegative(),
  /** Wall-clock time in milliseconds. */
  at: z.number().int().positive(),
  body: eventBodySchema,
});
export type GameEvent = z.infer<typeof gameEventSchema>;

/** Combine saved and on-device events. Safe to repeat: duplicates are dropped by id. */
export function mergeEvents(a: GameEvent[], b: GameEvent[]): GameEvent[] {
  const byId = new Map<string, GameEvent>();
  for (const event of [...a, ...b]) byId.set(event.id, event);
  return [...byId.values()].sort((x, y) => x.seq - y.seq || x.at - y.at || x.id.localeCompare(y.id));
}

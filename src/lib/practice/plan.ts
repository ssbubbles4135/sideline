import { z } from "zod";
import { DRILLS, type Drill, type Focus, type Skill } from "./drills";

export const blockSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().trim().min(1, "Give every activity a name.").max(80),
  minutes: z.number().int().min(1).max(120),
  notes: z.string().max(2000),
});
export type Block = z.infer<typeof blockSchema>;
export const blocksSchema = z.array(blockSchema).max(30);

export const totalMinutes = (blocks: Block[]) => blocks.reduce((sum, b) => sum + b.minutes, 0);

export const toBlock = (drill: Drill, id: string, minutes = drill.minutes): Block =>
  ({ id, title: drill.name, minutes, notes: drill.notes });

/** Build a starting plan: warm up, work on one skill, then play. */
export function buildPlan(focus: Focus, minutes: number, newId: () => string): Block[] {
  const of = (skill: Skill) => DRILLS.filter((d) => d.skill === skill);
  const skillDrills = of(focus);
  const shape: [Drill, number][] = [
    [of("Warm-up")[0]!, 0.15],
    ...(minutes >= 40 ? skillDrills.slice(0, 2) : skillDrills.slice(0, 1)).map((d, _, all): [Drill, number] => [d, 0.45 / all.length]),
    [of("Match play")[0]!, 0.4],
  ];
  const blocks = shape.map(([drill, share]) => toBlock(drill, newId(), Math.max(1, Math.round(minutes * share))));
  // Rounding differences go to the game, which every player wants longer anyway.
  const game = blocks.at(-1)!;
  game.minutes = Math.max(1, game.minutes + minutes - totalMinutes(blocks));
  return blocks;
}

/** Progress through a practice. Kept on the device, so a refresh does not lose it. */
export const runSchema = z.object({
  index: z.number().int().nonnegative(),
  /** Time already spent on this activity before the clock last started. */
  bankedMs: z.number().nonnegative(),
  startedAt: z.number().nullable(),
});
export type Run = z.infer<typeof runSchema>;

export const startRun = (now: number, index = 0): Run => ({ index, bankedMs: 0, startedAt: now });
export const elapsedMs = (run: Run, now: number) => run.bankedMs + (run.startedAt === null ? 0 : Math.max(0, now - run.startedAt));
export const pauseRun = (run: Run, now: number): Run => ({ ...run, bankedMs: elapsedMs(run, now), startedAt: null });
export const resumeRun = (run: Run, now: number): Run => (run.startedAt === null ? { ...run, startedAt: now } : run);
/** Move to another activity, staying paused if the clock was paused. */
export const moveRun = (run: Run, index: number, now: number): Run => ({ index, bankedMs: 0, startedAt: run.startedAt === null ? null : now });

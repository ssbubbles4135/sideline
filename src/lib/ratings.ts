import { z } from "zod";

export const RATED_SKILLS = [
  { key: "ballControl", label: "Ball control" },
  { key: "passing", label: "Passing" },
  { key: "shooting", label: "Shooting" },
  { key: "defending", label: "Defending" },
  { key: "teamwork", label: "Teamwork" },
  { key: "effort", label: "Effort" },
] as const;
export type SkillKey = (typeof RATED_SKILLS)[number]["key"];

/** Words rather than numbers, and no overall score, so players aren't ranked. */
export const LEVELS = ["New to it", "Learning", "Steady", "Strong"] as const;

const level = z.preprocess((v) => (v === "" || v === undefined || v === null ? undefined : v), z.coerce.number().int().min(1).max(LEVELS.length).optional());
export const scoresSchema = z.object({ ballControl: level, passing: level, shooting: level, defending: level, teamwork: level, effort: level });
export type Scores = Partial<Record<SkillKey, number>>;

export const levelName = (score: number) => LEVELS[score - 1] ?? "Not rated";

export type SkillProgress = { key: SkillKey; label: string; now: number; before: number | null };

/** The latest level for each skill and the one before it. `history` is newest first. */
export function progress(history: { scores: Scores }[]): SkillProgress[] {
  return RATED_SKILLS.flatMap(({ key, label }) => {
    const [now, before] = history.map((h) => h.scores[key]).filter((s): s is number => s !== undefined);
    return now === undefined ? [] : [{ key, label, now, before: before ?? null }];
  });
}

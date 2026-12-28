import type { EventKind } from "./types";

const normal = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function guessKind(text: string): EventKind {
  return /\b(practi[cs]e|training|train|scrimmage session)\b/i.test(text) ? "practice" : "game";
}

export function isSameTeam(a: string, b: string): boolean {
  const x = normal(a);
  const y = normal(b);
  return x !== "" && y !== "" && (x === y || ` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `));
}

/** Turn "Rockets vs Hawks" or "Game @ Hawks" into the other team's name. */
export function guessOpponent(summary: string, teamName: string): string {
  const text = summary.trim().replace(/^(game|match|league game|friendly)\s*[:\-–]\s*/i, "");
  const parts = text.split(/\s+(?:vs?\.?|versus|against|at|@)\s+|^(?:vs?\.?|versus|against|at|@)\s*/i)
    .map((part) => part?.trim()).filter((part): part is string => Boolean(part));
  const others = parts.filter((part) => !isSameTeam(part, teamName) && !/^(game|match)$/i.test(part));
  return others[0] ?? (text || "Opponent to be decided");
}

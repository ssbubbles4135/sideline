export const FORMATS = ["5v5", "7v7", "8v8", "9v9", "11v11"] as const;
export type Format = (typeof FORMATS)[number];

export type Spot = { label: string; x: number; y: number };

/** Outfield rows from defence to attack, usual shape first. The goalkeeper is always slot 0. */
export const FORMATIONS: Record<Format, [string, ...string[]]> = {
  "5v5": ["1-2-1", "2-2", "2-1-1", "1-1-2"],
  "7v7": ["2-3-1", "3-2-1", "2-2-2"],
  "8v8": ["3-3-1", "2-4-1", "3-2-2", "2-3-2"],
  "9v9": ["3-2-3", "3-3-2", "3-4-1", "2-4-2"],
  "11v11": ["4-3-3", "4-4-2", "4-2-3-1", "3-5-2"],
};

export const DEFAULTS: Record<Format, { halfMinutes: number; subMinutes: number }> = {
  "5v5": { halfMinutes: 20, subMinutes: 5 },
  "7v7": { halfMinutes: 25, subMinutes: 5 },
  "8v8": { halfMinutes: 25, subMinutes: 5 },
  "9v9": { halfMinutes: 30, subMinutes: 6 },
  "11v11": { halfMinutes: 40, subMinutes: 10 },
};

export const shape = (format: Format): string => FORMATIONS[format][0];

const rowsOf = (formation: string) => formation.split("-").map(Number);

export function playersOnField(format: Format): number {
  return 1 + rowsOf(shape(format)).reduce((sum, row) => sum + row, 0);
}

/** Pitch positions as percentages, own goal at the bottom. */
export function spots(format: Format, formation: string = shape(format)): Spot[] {
  const rows = rowsOf(formation);
  const result: Spot[] = [{ label: "Goalkeeper", x: 50, y: 89 }];
  rows.forEach((count, row) => {
    const label = row === 0 ? "Defence" : row === rows.length - 1 ? "Attack" : "Midfield";
    const y = 67 - (row * 54) / (rows.length - 1);
    for (let i = 0; i < count; i++) result.push({ label, x: ((i + 0.5) / count) * 100, y });
  });
  return result;
}

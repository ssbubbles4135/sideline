export const FORMATS = ["5v5", "7v7", "8v8", "9v9", "11v11"] as const;
export type Format = (typeof FORMATS)[number];

export type Spot = { label: string; x: number; y: number };

/** Outfield rows from defence to attack. The goalkeeper is always slot 0. */
const ROWS: Record<Format, number[]> = {
  "5v5": [1, 2, 1],
  "7v7": [2, 3, 1],
  "8v8": [3, 3, 1],
  "9v9": [3, 2, 3],
  "11v11": [4, 3, 3],
};

export const DEFAULTS: Record<Format, { halfMinutes: number; subMinutes: number }> = {
  "5v5": { halfMinutes: 20, subMinutes: 5 },
  "7v7": { halfMinutes: 25, subMinutes: 5 },
  "8v8": { halfMinutes: 25, subMinutes: 5 },
  "9v9": { halfMinutes: 30, subMinutes: 6 },
  "11v11": { halfMinutes: 40, subMinutes: 10 },
};

export function playersOnField(format: Format): number {
  return 1 + ROWS[format].reduce((sum, row) => sum + row, 0);
}

export function shape(format: Format): string {
  return ROWS[format].join("-");
}

/** Pitch positions as percentages, own goal at the bottom. */
export function spots(format: Format): Spot[] {
  const rows = ROWS[format];
  const labels = ["Defence", "Midfield", "Attack"];
  const result: Spot[] = [{ label: "Goalkeeper", x: 50, y: 89 }];
  rows.forEach((count, row) => {
    const y = 67 - (row * 54) / (rows.length - 1);
    for (let i = 0; i < count; i++) {
      result.push({ label: labels[row] ?? "Outfield", x: ((i + 0.5) / count) * 100, y });
    }
  });
  return result;
}

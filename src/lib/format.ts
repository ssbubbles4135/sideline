export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

export function clock(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Rounds up, so a countdown reads 0:00 only when it is over. */
export const countdown = (ms: number) => clock(Math.ceil(ms / 1000) * 1000);

export const wholeMinutes = (ms: number) => Math.round(ms / 60_000);

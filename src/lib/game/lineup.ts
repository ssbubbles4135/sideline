/** Lineup editing before kick-off. Every function returns a new lineup. */
export type Lineup = { slots: (string | null)[]; bench: string[] };

export function autoLineup(playerIds: string[], size: number): Lineup {
  return { slots: Array.from({ length: size }, (_, i) => playerIds[i] ?? null), bench: playerIds.slice(size) };
}

/** Exchange two players, wherever they are. */
export function exchange({ slots, bench }: Lineup, a: string, b: string): Lineup {
  const flip = <T extends string | null>(id: T) => (id === a ? b : id === b ? a : id);
  return { slots: slots.map(flip), bench: bench.map((id) => flip(id) ?? id) };
}

/** Move a player into an empty place. */
export function moveTo({ slots, bench }: Lineup, playerId: string, slot: number): Lineup {
  return {
    slots: slots.map((id, i) => (i === slot ? playerId : id === playerId ? null : id)),
    bench: bench.filter((id) => id !== playerId),
  };
}

/** Take a player out; the first substitute covers for a missing starter. */
export function withdraw({ slots, bench }: Lineup, playerId: string): Lineup {
  if (!slots.includes(playerId)) return { slots, bench: bench.filter((id) => id !== playerId) };
  return { slots: slots.map((id) => (id === playerId ? (bench[0] ?? null) : id)), bench: bench.slice(1) };
}

/** Bring a player in, filling an empty place if there is one. */
export function include({ slots, bench }: Lineup, playerId: string): Lineup {
  const gap = slots.indexOf(null);
  return gap === -1 ? { slots, bench: [...bench, playerId] } : moveTo({ slots, bench }, playerId, gap);
}

export type SnackSlot = { eventId: string; playerId: string | null };

/**
 * Give every empty game a family, sharing the job as evenly as possible.
 * `slots` must be in date order. Families who have done it least go first, then
 * those who did it longest ago, then roster order.
 */
export function fillSnackRota(slots: SnackSlot[], roster: string[]): { eventId: string; playerId: string }[] {
  if (roster.length === 0) return [];
  // Count every booking up front, including later ones, so nobody who already
  // picked a date is given an extra turn.
  const count = new Map(roster.map((id) => [id, slots.filter((s) => s.playerId === id).length]));
  const last = new Map(roster.map((id) => [id, -1]));
  const filled: { eventId: string; playerId: string }[] = [];
  slots.forEach((slot, index) => {
    let playerId = slot.playerId;
    if (!playerId) {
      playerId = roster.reduce((best, id) => {
        const difference = count.get(id)! - count.get(best)! || last.get(id)! - last.get(best)!;
        return difference < 0 ? id : best;
      });
      count.set(playerId, count.get(playerId)! + 1);
      filled.push({ eventId: slot.eventId, playerId });
    }
    if (last.has(playerId)) last.set(playerId, index);
  });
  return filled;
}

import type { Format } from "@/lib/game/formats";

export type SquadPlayer = { id: string; name: string; number: number | null };
export type GameInfo = {
  id: string; teamId: string; teamName: string; opponent: string;
  format: Format; halfMinutes: number; subMinutes: number;
};
export type Squad = Map<string, SquadPlayer>;

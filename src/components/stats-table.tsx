import { wholeMinutes } from "@/lib/format";
import type { PlayerLine } from "@/lib/game/state";

export type StatsRow = PlayerLine & { playerId: string; name: string; number: number | null; games?: number };

export function StatsTable({ rows, caption }: { rows: StatsRow[]; caption: string }) {
  const season = rows.some((row) => row.games !== undefined);
  const head = [...(season ? ["Games"] : []), "Min", "Goals", "Assists", "Shots", "Saves"];
  return (
    <div className="-mx-4 overflow-x-auto px-4">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b-2 border-ink text-xs sm:text-sm">
            <th scope="col" className="py-2 pr-2 font-semibold">Player</th>
            {head.map((label) => <th key={label} scope="col" className="px-1 py-2 text-right font-semibold sm:px-2">{label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.playerId} className="border-b border-line">
              <th scope="row" className="py-2.5 pr-2 font-semibold">
                <span className="grid grid-cols-[1.25rem_1fr] items-baseline gap-2 leading-tight">
                  <span className="type-number text-right text-lg text-slate">{row.number}</span>{row.name}
                </span>
              </th>
              {[...(season ? [row.games ?? 0] : []), wholeMinutes(row.playedMs), row.goal, row.assist, row.shot + row.goal, row.save].map((value, i) => (
                <td key={i} className={`type-number px-1 text-right sm:px-2 text-lg ${value === 0 ? "text-slate" : ""}`}>{value}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

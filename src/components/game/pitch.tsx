import { Shirt } from "@/components/shirt";
import { firstName, wholeMinutes } from "@/lib/format";
import { spots, type Format } from "@/lib/game/formats";
import type { Squad } from "./types";

type Props = {
  format: Format;
  slots: (string | null)[];
  squad: Squad;
  minutes?: (playerId: string) => number;
  selected: string | null;
  /** Called with the player there, or null for an empty place. */
  onTap: (playerId: string | null, slot: number) => void;
};

export function Pitch({ format, slots, squad, minutes, selected, onTap }: Props) {
  return (
    <div className="pitch relative aspect-[4/5] w-full overflow-hidden rounded-md" role="group" aria-label="Players on the field">
      <svg viewBox="0 0 80 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
        <g fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth=".5">
          <rect x="2" y="2" width="76" height="96" />
          <path d="M2 40h76M20 98V80h40v18M31 98v-7h18v7" />
          <circle cx="40" cy="40" r="10" />
        </g>
      </svg>
      {spots(format).map((spot, slot) => {
        const playerId = slots[slot] ?? null;
        const player = playerId ? squad.get(playerId) : undefined;
        const isSelected = playerId !== null && playerId === selected;
        const mins = playerId && minutes ? wholeMinutes(minutes(playerId)) : null;
        return (
          <button
            key={slot} type="button" onClick={() => onTap(playerId, slot)} aria-pressed={isSelected}
            aria-label={player ? `${player.name}, ${spot.label.toLowerCase()}${mins === null ? "" : `, ${mins} minutes played`}` : `Empty place, ${spot.label.toLowerCase()}`}
            style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
            className={`absolute grid w-[23%] max-w-24 -translate-x-1/2 -translate-y-1/2 justify-items-center rounded-lg py-1 text-white focus-visible:outline-bib ${isSelected ? "bg-ink" : ""}`}
          >
            <Shirt number={player?.number ?? null} tone={!player ? "empty" : slot === 0 ? "keeper" : "royal"} className="h-10 w-11 sm:h-12 sm:w-14" />
            <span className="max-w-full truncate px-0.5 text-sm leading-tight font-semibold">{player ? firstName(player.name) : "Empty"}</span>
            {mins !== null && <span className="type-number text-base leading-tight">{mins} min</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Bench({ title, playerIds, squad, minutes, selected, onTap }: {
  title: string; playerIds: string[]; squad: Squad; minutes?: (id: string) => number;
  selected: string | null; onTap: (playerId: string) => void;
}) {
  if (playerIds.length === 0) return null;
  return (
    <section>
      <h2 className="mb-2 font-bold">{title}</h2>
      <ul className="flex flex-wrap gap-2">
        {playerIds.map((id) => {
          const player = squad.get(id);
          return (
            <li key={id}>
              <button
                type="button" onClick={() => onTap(id)} aria-pressed={selected === id}
                className="flex min-h-12 items-center gap-2 rounded-lg border border-line bg-white px-3 font-semibold aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
              >
                <span className="type-number text-xl">{player?.number}</span>
                {firstName(player?.name ?? "Unknown")}
                {minutes && <span className="type-number text-base">{wholeMinutes(minutes(id))} min</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

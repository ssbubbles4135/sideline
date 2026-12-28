"use client";

import { useState } from "react";
import { saveEvent } from "@/app/planning-actions";
import { ActionForm } from "@/components/form";
import { useHydrated } from "@/components/local-date";
import type { EventKind } from "@/lib/schedule/types";

export type EventValues = { id: string; kind: EventKind; title: string; startsAt: string; timeTbd: boolean; location: string };

const pad = (n: number) => String(n).padStart(2, "0");

function Fields({ event }: { event?: EventValues }) {
  const start = event ? new Date(event.startsAt) : null;
  const [kind, setKind] = useState<EventKind>(event?.kind ?? "game");
  const [date, setDate] = useState(start ? `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}` : "");
  const [time, setTime] = useState(start && !event?.timeTbd ? `${pad(start.getHours())}:${pad(start.getMinutes())}` : "");
  const when = date ? new Date(`${date}T${time || "12:00"}`) : null;
  return (
    <>
      <fieldset className="col-span-full flex gap-2">
        <legend className="sr-only">Type</legend>
        {(["game", "practice"] as const).map((option) => (
          <label key={option} className="flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-lg border border-slate/60 bg-white font-semibold has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-royal">
            <input type="radio" name="kind" value={option} checked={kind === option} onChange={() => setKind(option)} className="sr-only" />
            {option === "game" ? "Game" : "Practice"}
          </label>
        ))}
      </fieldset>
      <label className="field col-span-full">{kind === "game" ? "Opponent" : "Name (optional)"}
        <input name="title" required={kind === "game"} maxLength={120} defaultValue={event?.title} autoComplete="off" />
      </label>
      <label className="field">Date<input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <label className="field">Time (if known)<input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
      <label className="field col-span-full">Location<input name="location" maxLength={200} defaultValue={event?.location} autoComplete="off" /></label>
      <input type="hidden" name="startsAt" value={when && !Number.isNaN(when.getTime()) ? when.toISOString() : ""} />
      <input type="hidden" name="timeTbd" value={String(!time)} />
    </>
  );
}

export function EventForm({ teamId, event }: { teamId: string; event?: EventValues }) {
  const hydrated = useHydrated();
  const [round, setRound] = useState(0);
  // Dates are read in this device's time zone, so wait until we're on it.
  if (!hydrated) return null;
  return (
    <ActionForm
      action={saveEvent.bind(null, teamId, event?.id ?? null)} submit={event ? "Save changes" : "Add to schedule"}
      savedMessage={event ? "Saved" : "Added to the schedule"} className="grid grid-cols-2 gap-3 *:[button]:col-span-full"
      onSaved={() => { if (!event) setRound(round + 1); }}
    >
      <Fields key={round} event={event} />
    </ActionForm>
  );
}

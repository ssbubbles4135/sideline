import Link from "next/link";
import { deleteEvent, startScheduledGame } from "@/app/planning-actions";
import { ConfirmButton } from "@/components/form";
import { LocalDate } from "@/components/local-date";
import { EventForm, type EventValues } from "./event-form";

type Props = { teamId: string; event: EventValues; snack: string | null; gameId: string | null; practiceId: string | null; canPlay: boolean };

export function EventRow({ teamId, event, snack, gameId, practiceId, canPlay }: Props) {
  return (
    <li className="grid grid-cols-[3rem_1fr_auto] gap-x-3 py-3">
      <p className="text-center leading-none">
        <span className="block text-sm font-semibold text-slate"><LocalDate iso={event.startsAt} style="month" /></span>
        <span className="type-number block text-4xl"><LocalDate iso={event.startsAt} style="day" /></span>
      </p>
      <div className="min-w-0">
        <p className="text-lg leading-tight font-semibold break-words">{event.title}</p>
        <p className="text-sm text-slate">
          <LocalDate iso={event.startsAt} style="weekday" />, {event.timeTbd ? "time to be decided" : <LocalDate iso={event.startsAt} style="time" />}
        </p>
        {event.location && <p className="text-sm break-words text-slate">{event.location}</p>}
        {snack && <p className="text-sm text-slate">Snacks: {snack}</p>}
      </div>
      {event.kind === "practice" ? (
        <Link href={practiceId ? `/teams/${teamId}/practice/${practiceId}` : `/teams/${teamId}/practice?event=${event.id}`} className="btn btn-plain self-start px-3">
          {practiceId ? "Open plan" : "Plan"}
        </Link>
      ) : gameId ? (
        <Link href={`/games/${gameId}`} className="btn btn-plain self-start px-3">Open game</Link>
      ) : canPlay && (
        <form action={startScheduledGame.bind(null, teamId, event.id)}><button className="btn btn-primary px-3">Pick lineup</button></form>
      )}
      <details className="col-span-2 col-start-2">
        <summary className="btn-text cursor-pointer text-sm">Edit</summary>
        <div className="grid gap-2 pt-2 pb-3">
          <EventForm teamId={teamId} event={event} />
          <ConfirmButton label="Remove from schedule" confirm={`Remove ${event.title}`} action={deleteEvent.bind(null, teamId, event.id)} />
        </div>
      </details>
    </li>
  );
}

import ICAL from "ical.js";
import { guessKind, guessOpponent } from "./describe";
import { MAX_ITEMS, type ParseResult, type ScheduleItem } from "./types";

/** How far ahead to expand repeating events. */
const HORIZON_MS = 366 * 86_400_000;

/** Find the moment when a clock in `zone` shows the given local time. */
export function zonedTime(zone: string, year: number, month: number, day: number, hour: number, minute: number): Date {
  const target = Date.UTC(year, month - 1, day, hour, minute);
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric",
  });
  const shown = (ms: number) => {
    const part = Object.fromEntries(format.formatToParts(ms).map((p) => [p.type, Number(p.value)]));
    return Date.UTC(part.year!, part.month! - 1, part.day, part.hour, part.minute);
  };
  // Two passes settle on the right offset around daylight saving changes.
  let guess = target;
  for (let i = 0; i < 2; i++) guess += target - shown(guess);
  return new Date(guess);
}

function toDate(time: ICAL.Time, tzid: string | undefined): Date {
  // The file usually defines its own time zones. If it only names one, look it up.
  if (tzid && time.zone === ICAL.Timezone.localTimezone) {
    try {
      return zonedTime(tzid, time.year, time.month, time.day, time.hour, time.minute);
    } catch {
      // Not a zone this device knows, so read it as local time.
    }
  }
  return time.isDate ? new Date(time.year, time.month - 1, time.day, 12) : time.toJSDate();
}

export function parseIcs(text: string, teamName: string, now = new Date()): ParseResult {
  let calendar: ICAL.Component;
  try {
    calendar = new ICAL.Component(ICAL.parse(text));
  } catch {
    return { items: [], ambiguousDates: false, problems: ["This calendar file is damaged or incomplete. Try downloading it again."] };
  }
  const components = calendar.getAllSubcomponents("vevent");
  const changes = components.filter((c) => c.hasProperty("recurrence-id"));
  const items: ScheduleItem[] = [];
  const problems: string[] = [];

  const add = (event: ICAL.Event, start: ICAL.Time, key: string) => {
    if (String(event.component.getFirstPropertyValue("status") ?? "").toUpperCase() === "CANCELLED") return;
    const tzid = event.component.getFirstProperty("dtstart")?.getFirstParameter("tzid");
    const summary = (event.summary ?? "").trim();
    const kind = guessKind(summary);
    items.push({
      importKey: `ics|${key}`.slice(0, 300),
      kind,
      title: (kind === "practice" ? summary : guessOpponent(summary, teamName)).slice(0, 120) || "Practice",
      startsAt: toDate(start, tzid).toISOString(),
      timeTbd: start.isDate,
      location: (event.location ?? "").replace(/\s*\n\s*/g, ", ").trim().slice(0, 200),
    });
  };

  for (const component of components) {
    if (component.hasProperty("recurrence-id")) continue;
    const name = String(component.getFirstPropertyValue("summary") ?? "Unnamed event");
    try {
      const uid = String(component.getFirstPropertyValue("uid") ?? `${name}|${component.getFirstPropertyValue("dtstart")}`);
      const event = new ICAL.Event(component, { exceptions: changes.filter((c) => c.getFirstPropertyValue("uid") === uid) });
      if (!event.startDate) throw new Error("No start");
      if (!event.isRecurring()) {
        add(event, event.startDate, uid);
        continue;
      }
      const iterator = event.iterator();
      for (let next = iterator.next(); next && items.length < MAX_ITEMS; next = iterator.next()) {
        if (next.toJSDate().getTime() > now.getTime() + HORIZON_MS) break;
        const details = event.getOccurrenceDetails(next);
        add(details.item, details.startDate, `${uid}|${details.recurrenceId}`);
      }
    } catch {
      problems.push(`Couldn't read "${name}".`);
    }
  }
  if (items.length > MAX_ITEMS) problems.push(`Only the first ${MAX_ITEMS} events were read.`);
  items.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return { items: items.slice(0, MAX_ITEMS), problems, ambiguousDates: false };
}

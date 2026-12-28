"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { importSchedule } from "@/app/planning-actions";
import { LocalDate } from "@/components/local-date";
import { parseCsv } from "@/lib/schedule/csv";
import type { DateOrder, EventKind, ParseResult } from "@/lib/schedule/types";

const MAX_BYTES = 2_000_000;
type Loaded = { text: string; result: ParseResult; order: DateOrder };

const failed = (problem: string): ParseResult => ({ items: [], problems: [problem], ambiguousDates: false });

async function parse(text: string, teamName: string, order: DateOrder): Promise<ParseResult> {
  if (text.startsWith("PK")) return failed("This is an Excel file. Save it as CSV, or copy the cells and paste them below.");
  if (/BEGIN:VCALENDAR/i.test(text)) return (await import("@/lib/schedule/ics")).parseIcs(text, teamName);
  return parseCsv(text, teamName, order);
}

export function ScheduleImporter({ teamId, teamName }: { teamId: string; teamName: string }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [kinds, setKinds] = useState<Record<string, EventKind>>({});
  const [done, setDone] = useState<{ added: number; updated: number } | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  async function load(text: string, order: DateOrder = navigator.language === "en-US" ? "month-first" : "day-first") {
    const result = text.length > MAX_BYTES ? failed("This file is too large to be a team schedule.") : await parse(text, teamName, order);
    result.items.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const now = new Date().toISOString();
    setLoaded({ text, result, order });
    // Past events are rarely wanted, so leave them unticked.
    setSkipped(new Set(result.items.filter((i) => i.startsAt < now).map((i) => i.importKey)));
    setKinds({});
    setDone(null);
    setError(undefined);
  }

  const items = loaded?.result.items ?? [];
  const chosen = items.filter((i) => !skipped.has(i.importKey)).map((i) => ({ ...i, kind: kinds[i.importKey] ?? i.kind }));

  if (done) {
    return (
      <div role="status">
        <p className="text-lg font-semibold">
          {done.added} {done.added === 1 ? "event" : "events"} added{done.updated > 0 && `, ${done.updated} updated`}.
        </p>
        <Link href={`/teams/${teamId}`} className="btn btn-primary mt-4">See schedule</Link>
      </div>
    );
  }
  return (
    <div className="grid gap-5">
      <label className="field">Schedule file
        <input
          type="file" accept=".ics,.csv,.tsv,.txt,text/calendar,text/csv" className="file:mr-3 file:rounded-md file:border-0 file:bg-ink file:px-3 file:py-1.5 file:font-semibold file:text-white"
          onChange={async (e) => { const file = e.target.files?.[0]; if (file) await load(await file.text()); }}
        />
      </label>
      <details>
        <summary className="btn-text cursor-pointer">Paste from a spreadsheet instead</summary>
        <form className="mt-2 grid gap-3" onSubmit={(e) => { e.preventDefault(); void load(String(new FormData(e.currentTarget).get("text"))); }}>
          <label className="field">Copied cells, including the column names
            <textarea name="text" rows={5} required placeholder={"Date\tTime\tOpponent\tLocation"} />
          </label>
          <button className="btn btn-plain">Read schedule</button>
        </form>
      </details>

      {loaded && (
        <section aria-live="polite" className="grid gap-4">
          {loaded.result.problems.length > 0 && (
            <ul className="border-l-4 border-off pl-3">
              {loaded.result.problems.slice(0, 8).map((problem) => <li key={problem}>{problem}</li>)}
              {loaded.result.problems.length > 8 && <li>And {loaded.result.problems.length - 8} more rows.</li>}
            </ul>
          )}
          {loaded.result.ambiguousDates && (
            <label className="field">How this file writes dates
              <select value={loaded.order} onChange={(e) => void load(loaded.text, e.target.value as DateOrder)}>
                <option value="month-first">Month first (3/14 is March 14)</option>
                <option value="day-first">Day first (14/3 is March 14)</option>
              </select>
            </label>
          )}
          {items.length === 0 ? <p className="font-semibold">No events found.</p> : (
            <>
              <div>
                <h2 className="text-xl font-bold">Check before adding</h2>
                <p className="text-slate">Untick anything you don&apos;t need. Past events start unticked.</p>
              </div>
              <ul className="divide-y divide-line border-y border-line">
                {items.map((item) => {
                  const kind = kinds[item.importKey] ?? item.kind;
                  return (
                    <li key={item.importKey} className="grid grid-cols-[1fr_auto] items-center gap-3 py-2">
                      <label className="flex min-h-12 min-w-0 cursor-pointer items-center gap-3">
                        <input
                          type="checkbox" className="size-6 shrink-0 accent-royal" checked={!skipped.has(item.importKey)}
                          onChange={(e) => { const next = new Set(skipped); if (e.target.checked) next.delete(item.importKey); else next.add(item.importKey); setSkipped(next); }}
                        />
                        <span className="min-w-0">
                          <span className="block font-semibold break-words">{item.title}</span>
                          <span className="block text-sm text-slate">
                            <LocalDate iso={item.startsAt} style="short" />, {item.timeTbd ? "time to be decided" : <LocalDate iso={item.startsAt} style="time" />}
                            {item.location && `, ${item.location}`}
                          </span>
                        </span>
                      </label>
                      <select
                        aria-label={`Type for ${item.title}`} value={kind} className="min-h-11 rounded-lg border border-slate/60 bg-white px-2"
                        onChange={(e) => setKinds({ ...kinds, [item.importKey]: e.target.value as EventKind })}
                      >
                        <option value="game">Game</option>
                        <option value="practice">Practice</option>
                      </select>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button" className="btn btn-primary" disabled={pending || chosen.length === 0}
                onClick={() => startTransition(async () => {
                  const result = await importSchedule(teamId, chosen);
                  if ("error" in result) setError(result.error);
                  else setDone(result);
                })}
              >
                Add {chosen.length} {chosen.length === 1 ? "event" : "events"}
              </button>
              {error && <p className="font-semibold text-off">{error}</p>}
            </>
          )}
        </section>
      )}
    </div>
  );
}

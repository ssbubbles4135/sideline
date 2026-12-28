import { describe, expect, it } from "vitest";
import { parseCsv, parseDate, parseTable, parseTime } from "./csv";
import { guessOpponent } from "./describe";
import { parseIcs, zonedTime } from "./ics";
import { scheduleItemSchema } from "./types";

const local = (...args: [number, number, number, number, number]) => new Date(...args).toISOString();
const today = new Date(2027, 1, 1);

describe("opponent names", () => {
  it.each([
    ["Rockets vs Hawks", "Hawks"], ["Hawks at Riverside Rockets", "Hawks"], ["@ Hawks", "Hawks"],
    ["vs. Hawks", "Hawks"], ["Game: Hawks v Rockets", "Hawks"], ["Hawks", "Hawks"], ["", "Opponent to be decided"],
  ])("%s", (summary, expected) => expect(guessOpponent(summary, "Riverside Rockets")).toBe(expected));
});

describe("spreadsheet import", () => {
  it("reads quoted cells and text pasted from a spreadsheet", () => {
    expect(parseTable('a,b\r\n"x, ""y""",z\n\n')).toEqual([["a", "b"], ['x, "y"', "z"]]);
    expect(parseTable("a\tb\n1,2\t3")).toEqual([["a", "b"], ["1,2", "3"]]);
  });

  it("reads common dates and times", () => {
    expect(parseDate("2027-03-04", "month-first")).toEqual({ year: 2027, month: 3, day: 4 });
    expect(parseDate("3/4/27", "month-first")).toEqual({ year: 2027, month: 3, day: 4 });
    expect(parseDate("3/4/2027", "day-first")).toEqual({ year: 2027, month: 4, day: 3 });
    expect(parseDate("Sat, March 6th", "month-first", today)).toEqual({ year: 2027, month: 3, day: 6 });
    expect(parseDate("Jan 5", "month-first", new Date(2026, 11, 26))).toEqual({ year: 2027, month: 1, day: 5 });
    expect(parseDate("2/30/2027", "month-first")).toBeNull();
    expect(parseTime("5:30 PM")).toEqual({ hour: 17, minute: 30 });
    expect(parseTime("12am")).toEqual({ hour: 0, minute: 0 });
    expect(parseTime("17:05")).toEqual({ hour: 17, minute: 5 });
    expect(parseTime("TBD")).toBeNull();
  });

  it("reads home and away columns, practices, missing times and bad rows", () => {
    const csv = [
      "Date,Time,Home,Away,Type,Field",
      "3/13/2027,9:00 AM,Riverside Rockets,Hawks,Game,Field 2",
      "3/20/2027,TBD,Eagles,Rockets,Game,",
      "3/16/2027,5:30 PM,,,Practice,Main park",
      "soon,,A,B,Game,",
    ].join("\n");
    const result = parseCsv(csv, "Riverside Rockets", "day-first", today);
    expect(result.ambiguousDates).toBe(false);
    expect(result.items).toMatchObject([
      { kind: "game", title: "Hawks", startsAt: local(2027, 2, 13, 9, 0), timeTbd: false, location: "Field 2" },
      { kind: "game", title: "Eagles", timeTbd: true },
      { kind: "practice", title: "Practice", startsAt: local(2027, 2, 16, 17, 30) },
    ]);
    expect(result.problems).toEqual(['Row 5: can\'t read the date "soon".']);
    for (const item of result.items) expect(scheduleItemSchema.safeParse(item).success).toBe(true);
  });

  it("reads a combined date and time, and flags dates that could be read two ways", () => {
    const result = parseCsv("Start,Opponent\n3/4/2027 6:15 PM,Hawks\n3/4/2027 8pm,Hawks", "Rockets", "day-first", today);
    expect(result.ambiguousDates).toBe(true);
    expect(result.items.map((i) => i.startsAt)).toEqual([local(2027, 3, 3, 18, 15), local(2027, 3, 3, 20, 0)]);
    expect(new Set(result.items.map((i) => i.importKey)).size).toBe(2);
  });

  it("explains a missing date column", () => {
    expect(parseCsv("Opponent\nHawks", "Rockets", "month-first").problems[0]).toMatch(/Date/);
  });
});

describe("calendar import", () => {
  const ics = (...events: string[]) => ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:test", ...events, "END:VCALENDAR"].join("\r\n");
  const event = (...lines: string[]) => ["BEGIN:VEVENT", ...lines, "END:VEVENT"].join("\r\n");

  it("handles UTC, named time zones, all-day events and cancelled games", () => {
    const { items } = parseIcs(ics(
      event("UID:1", "DTSTART:20270313T150000Z", "SUMMARY:Rockets vs Hawks", "LOCATION:Field 2\\nMain St"),
      event("UID:2", "DTSTART;TZID=America/New_York:20270320T090000", "SUMMARY:@ Eagles"),
      event("UID:3", "DTSTART;VALUE=DATE:20270327", "SUMMARY:vs Owls"),
      event("UID:4", "DTSTART:20270328T150000Z", "SUMMARY:vs Bears", "STATUS:CANCELLED"),
    ), "Rockets", today);
    expect(items).toMatchObject([
      { importKey: "ics|1", title: "Hawks", startsAt: "2027-03-13T15:00:00.000Z", location: "Field 2, Main St" },
      { title: "Eagles", startsAt: "2027-03-20T13:00:00.000Z", timeTbd: false },
      { title: "Owls", timeTbd: true },
    ]);
  });

  it("expands weekly practices, with one moved and one removed", () => {
    const { items, problems } = parseIcs(ics(
      event("UID:p", "DTSTART:20270302T223000Z", "RRULE:FREQ=WEEKLY;COUNT=4", "EXDATE:20270309T223000Z", "SUMMARY:Team practice"),
      event("UID:p", "RECURRENCE-ID:20270316T223000Z", "DTSTART:20270317T223000Z", "SUMMARY:Team practice"),
    ), "Rockets", today);
    expect(problems).toEqual([]);
    expect(items.map((i) => i.startsAt.slice(0, 10))).toEqual(["2027-03-02", "2027-03-17", "2027-03-23"]);
    expect(items.every((i) => i.kind === "practice")).toBe(true);
    expect(new Set(items.map((i) => i.importKey)).size).toBe(3);
  });

  it("stops expanding an endless series after a year", () => {
    const { items } = parseIcs(ics(event("UID:p", "DTSTART:20270302T223000Z", "RRULE:FREQ=WEEKLY", "SUMMARY:Practice")), "Rockets", today);
    expect(items.length).toBeGreaterThan(45);
    expect(items.length).toBeLessThan(54);
  });

  it("converts time zones on both sides of a clock change", () => {
    expect(zonedTime("America/New_York", 2027, 3, 13, 9, 0).toISOString()).toBe("2027-03-13T14:00:00.000Z");
    expect(zonedTime("America/New_York", 2027, 3, 14, 9, 0).toISOString()).toBe("2027-03-14T13:00:00.000Z");
  });

  it("explains a damaged file", () => {
    expect(parseIcs("BEGIN:VCALENDAR\nnonsense", "Rockets").problems).toHaveLength(1);
  });
});

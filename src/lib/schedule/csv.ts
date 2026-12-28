import { guessKind, guessOpponent, isSameTeam } from "./describe";
import { MAX_ITEMS, type DateOrder, type ParseResult, type ScheduleItem } from "./types";

/** Split delimited text into rows, allowing quoted cells with commas or line breaks. */
export function parseTable(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const firstLine = source.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = ["\t", ";", ","].find((d) => firstLine.includes(d)) ?? ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endCell = () => { row.push(cell.trim()); cell = ""; };
  const endRow = () => { endCell(); if (row.some(Boolean)) rows.push(row); row = []; };
  for (let i = 0; i < source.length; i++) {
    const char = source[i]!;
    if (quoted) {
      if (char !== '"') cell += char;
      else if (source[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (char === '"' && cell.trim() === "") { quoted = true; cell = ""; }
    else if (char === delimiter) endCell();
    else if (char === "\n") endRow();
    else if (char !== "\r") cell += char;
  }
  endRow();
  return rows;
}

const COLUMNS = {
  date: /^(start |game |event )?date$|^day$/,
  dateTime: /^(date ?(and|&|\/)? ?time|datetime|start|starts|starts at)$/,
  time: /^((start|game|event|kick ?off) )?time$|^kick ?off$/,
  kind: /^(type|event type|kind|category)$/,
  opponent: /^(opponent|opposition|against|versus|vs)$/,
  home: /^home( team)?$/,
  away: /^(away|visitor|visiting)( team)?$/,
  title: /^(title|event|event name|name|summary|subject|description|game|match)$/,
  location: /^(location|venue|field|field name|place|address|where|ground|pitch)$/,
};
type Column = keyof typeof COLUMNS;

function findColumns(header: string[]): Partial<Record<Column, number>> {
  const names = header.map((h) => h.toLowerCase().replace(/[_\-.]+/g, " ").trim());
  const found: Partial<Record<Column, number>> = {};
  for (const key of Object.keys(COLUMNS) as Column[]) {
    const index = names.findIndex((name) => COLUMNS[key].test(name));
    if (index !== -1) found[key] = index;
  }
  return found;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
type Day = { year: number; month: number; day: number };

function checked(year: number, month: number, day: number): Day | null {
  const fullYear = year < 100 ? 2000 + year : year;
  const date = new Date(fullYear, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day ? { year: fullYear, month, day } : null;
}

export function parseDate(text: string, order: DateOrder, today = new Date()): Day | null {
  const iso = /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(text);
  if (iso) return checked(+iso[1]!, +iso[2]!, +iso[3]!);
  const numeric = /(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})/.exec(text);
  if (numeric) {
    const [a, b, year] = [+numeric[1]!, +numeric[2]!, +numeric[3]!];
    return order === "month-first" ? checked(year, a, b) : checked(year, b, a);
  }
  const month = new RegExp(`\\b(${MONTHS.join("|")})[a-z]*\\b`, "i").exec(text);
  if (!month) return null;
  const rest = text.replace(month[0], " ");
  const day = /\b(\d{1,2})(st|nd|rd|th)?\b(?!:)/i.exec(rest);
  if (!day) return null;
  const monthNumber = MONTHS.indexOf(month[1]!.toLowerCase()) + 1;
  const year = /\b(20\d{2})\b/.exec(rest);
  if (year) return checked(+year[1]!, monthNumber, +day[1]!);
  // No year given: assume the coming season, not one that ended months ago.
  const guess = checked(today.getFullYear(), monthNumber, +day[1]!);
  const halfYear = 183 * 86_400_000;
  if (guess && new Date(guess.year, guess.month - 1, guess.day).getTime() < today.getTime() - halfYear) {
    return checked(guess.year + 1, monthNumber, +day[1]!);
  }
  return guess;
}

export function parseTime(text: string): { hour: number; minute: number } | null {
  const match = /\b(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*([ap])\.?m\b\.?/i.exec(text) ?? /\b(\d{1,2}):(\d{2})(?::\d{2})?\b/.exec(text);
  if (!match) return null;
  let hour = +match[1]!;
  const minute = +(match[2] ?? 0);
  const half = match[3]?.toLowerCase();
  if (half) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (half === "p" ? 12 : 0);
  }
  return hour < 24 && minute < 60 ? { hour, minute } : null;
}

/** Work out the date order from the file: a first number above 12 must be a day. */
function detectOrder(dates: string[]): DateOrder | null {
  let ambiguous = false;
  for (const text of dates) {
    const match = /^\D*(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/.exec(text);
    if (!match) continue;
    if (+match[1]! > 12) return "day-first";
    if (+match[2]! > 12) return "month-first";
    if (match[1] !== match[2]) ambiguous = true;
  }
  return ambiguous ? null : "month-first";
}

export function parseCsv(text: string, teamName: string, fallbackOrder: DateOrder, today = new Date()): ParseResult {
  const [header, ...rows] = parseTable(text);
  const columns = findColumns(header ?? []);
  const dateColumn = columns.date ?? columns.dateTime;
  if (!header || dateColumn === undefined) {
    return { items: [], ambiguousDates: false, problems: ["The first row needs column names, including one called Date."] };
  }
  const at = (row: string[], key: Column) => (columns[key] === undefined ? "" : (row[columns[key]] ?? ""));
  const detected = detectOrder(rows.map((row) => row[dateColumn] ?? ""));
  const order = detected ?? fallbackOrder;
  const items: ScheduleItem[] = [];
  const problems: string[] = [];
  const seen = new Map<string, number>();

  rows.slice(0, MAX_ITEMS).forEach((row, index) => {
    const dateText = row[dateColumn] ?? "";
    const date = parseDate(dateText, order, today);
    if (!date) {
      problems.push(`Row ${index + 2}: ${dateText ? `can't read the date "${dateText}"` : "no date"}.`);
      return;
    }
    const time = parseTime(at(row, "time")) ?? parseTime(columns.dateTime === undefined ? dateText : at(row, "dateTime"));
    const summary = at(row, "title");
    const kind = guessKind(`${at(row, "kind")} ${summary} ${at(row, "opponent")}`);
    const [home, away] = [at(row, "home"), at(row, "away")];
    const title = kind === "practice"
      ? summary || "Practice"
      : at(row, "opponent").replace(/^(vs?\.?|at|@)\s+/i, "") ||
        (home && away ? (isSameTeam(home, teamName) ? away : home) : home || away) ||
        guessOpponent(summary, teamName);

    const day = `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
    const base = `csv|${day}|${kind}|${title.toLowerCase()}`.slice(0, 280);
    const repeat = (seen.get(base) ?? 0) + 1;
    seen.set(base, repeat);
    items.push({
      importKey: repeat > 1 ? `${base}|${repeat}` : base,
      kind,
      title: title.slice(0, 120),
      startsAt: new Date(date.year, date.month - 1, date.day, time?.hour ?? 12, time?.minute ?? 0).toISOString(),
      timeTbd: !time,
      location: at(row, "location").slice(0, 200),
    });
  });
  if (rows.length > MAX_ITEMS) problems.push(`Only the first ${MAX_ITEMS} rows were read.`);
  return { items, problems, ambiguousDates: detected === null };
}

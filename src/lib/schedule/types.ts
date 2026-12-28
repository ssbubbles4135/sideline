import { z } from "zod";

export const EVENT_KINDS = ["game", "practice"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export const scheduleItemSchema = z.object({
  /** Stays the same between imports, so importing again updates instead of duplicating. */
  importKey: z.string().min(1).max(300),
  kind: z.enum(EVENT_KINDS),
  /** The opponent for a game, or a name for a practice. */
  title: z.string().trim().min(1).max(120),
  startsAt: z.iso.datetime(),
  /** The date is set but the time is not. */
  timeTbd: z.boolean(),
  location: z.string().trim().max(200),
});
export type ScheduleItem = z.infer<typeof scheduleItemSchema>;
export const MAX_ITEMS = 500;

export type ParseResult = {
  items: ScheduleItem[];
  /** Rows that could not be read, in words a coach can act on. */
  problems: string[];
  /** True when dates like 3/4/2027 could be read either way. */
  ambiguousDates: boolean;
};
export type DateOrder = "month-first" | "day-first";

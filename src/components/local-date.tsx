"use client";

import { useSyncExternalStore } from "react";

const nothing = () => () => {};
/** False on the server and during the first render, then true. */
export const useHydrated = () => useSyncExternalStore(nothing, () => true, () => false);

const STYLES = {
  day: { day: "numeric" },
  month: { month: "short" },
  weekday: { weekday: "long" },
  short: { weekday: "short", month: "short", day: "numeric" },
  time: { hour: "numeric", minute: "2-digit" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

/** Shows a date in the reader's time zone, which the server may not share. */
export function LocalDate({ iso, style }: { iso: string; style: keyof typeof STYLES }) {
  const hydrated = useHydrated();
  return (
    <time dateTime={iso} key={String(hydrated)} suppressHydrationWarning>
      {new Date(iso).toLocaleString("en", STYLES[style])}
    </time>
  );
}

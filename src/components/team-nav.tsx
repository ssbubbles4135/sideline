"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  ["", "Games"], ["/practice", "Practice"], ["/tactics", "Tactics"], ["/roster", "Roster"],
  ["/snacks", "Snacks"], ["/stats", "Stats"], ["/notes", "Notes"], ["/settings", "Settings"],
] as const;
/** Tabs that move to the More page on a phone. */
export const MORE = TABS.slice(4);

const LINK = "min-h-12 items-center border-b-4 border-transparent px-1.5 font-semibold text-white/80 hover:text-white focus-visible:outline-bib aria-[current=page]:border-bib aria-[current=page]:text-white";

export function TeamNav({ teamId }: { teamId: string }) {
  const path = usePathname();
  const base = `/teams/${teamId}`;
  const current = (suffix: string) =>
    (suffix ? path.startsWith(base + suffix) : path === base || path.startsWith(`${base}/schedule`)) ? "page" : undefined;
  const inMore = path.startsWith(`${base}/more`) || MORE.some(([suffix]) => current(suffix));
  return (
    <nav aria-label="Team" className="mx-auto flex max-w-2xl justify-between px-2.5">
      {TABS.map(([suffix, label], i) => (
        <Link key={label} href={base + suffix} aria-current={current(suffix)} className={`${LINK} ${i < 4 ? "flex" : "hidden sm:flex"}`}>{label}</Link>
      ))}
      <Link href={`${base}/more`} aria-current={inMore ? "page" : undefined} className={`${LINK} flex sm:hidden`}>More</Link>
    </nav>
  );
}

export function MoreLinks({ teamId }: { teamId: string }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {MORE.map(([suffix, label]) => (
        <li key={label}><Link href={`/teams/${teamId}${suffix}`} className="flex min-h-16 items-center text-lg font-semibold hover:text-royal">{label}</Link></li>
      ))}
    </ul>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [["", "Games"], ["/roster", "Roster"], ["/stats", "Stats"], ["/notes", "Notes"], ["/settings", "Settings"]] as const;

export function TeamNav({ teamId }: { teamId: string }) {
  const path = usePathname();
  return (
    <nav aria-label="Team" className="mx-auto flex max-w-2xl justify-between px-2 sm:justify-start sm:gap-4">
      {TABS.map(([suffix, label]) => {
        const href = `/teams/${teamId}${suffix}`;
        return (
          <Link
            key={label} href={href} aria-current={path === href ? "page" : undefined}
            className="flex min-h-12 items-center border-b-4 border-transparent px-2 font-semibold text-white/80 hover:text-white focus-visible:outline-bib aria-[current=page]:border-bib aria-[current=page]:text-white"
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

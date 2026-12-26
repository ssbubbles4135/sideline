import type { Metadata } from "next";
import Link from "next/link";
import { TeamNav } from "@/components/team-nav";
import { requireTeam } from "@/db/queries";

type Props = { params: Promise<{ teamId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await requireTeam((await params).teamId)).name };
}

export default async function TeamLayout({ params, children }: Props & { children: React.ReactNode }) {
  const team = await requireTeam((await params).teamId);
  return (
    <>
      <header className="bg-ink pt-4 text-white">
        <div className="mx-auto flex max-w-2xl items-baseline justify-between gap-4 px-4 pb-3">
          <p className="type-wide min-w-0 text-2xl break-words">{team.name}</p>
          <Link href="/" className="shrink-0 py-2 text-sm font-semibold text-white/80 hover:text-white focus-visible:outline-bib">All teams</Link>
        </div>
        <TeamNav teamId={team.id} />
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6">{children}</main>
    </>
  );
}

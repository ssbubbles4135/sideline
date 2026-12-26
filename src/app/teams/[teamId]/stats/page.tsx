import { StatsTable } from "@/components/stats-table";
import { getDb } from "@/db";
import { seasonStats } from "@/db/games";
import { requireTeam } from "@/db/queries";

export default async function StatsPage({ params }: { params: Promise<{ teamId: string }> }) {
  const team = await requireTeam((await params).teamId);
  const rows = await seasonStats(await getDb(), team.id);
  const played = rows.some((row) => row.games > 0);
  return (
    <>
      <h1 className="mb-3 text-2xl font-bold">Season stats</h1>
      {played
        ? <StatsTable rows={rows} caption={`${team.name} season totals`} />
        : <p className="text-slate">Totals appear here after your first finished game.</p>}
    </>
  );
}

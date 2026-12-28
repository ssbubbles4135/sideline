import { MoreLinks } from "@/components/team-nav";
import { requireTeam } from "@/db/queries";

export default async function MorePage({ params }: { params: Promise<{ teamId: string }> }) {
  const team = await requireTeam((await params).teamId);
  return (
    <>
      <h1 className="mb-3 text-2xl font-bold">More</h1>
      <MoreLinks teamId={team.id} />
    </>
  );
}

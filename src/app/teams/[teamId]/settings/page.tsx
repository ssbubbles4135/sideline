import { deleteTeam, updateTeam } from "@/app/actions";
import { ActionForm, ConfirmButton } from "@/components/form";
import { TeamFields } from "@/components/team-fields";
import { Coaches, LeaveTeam } from "@/components/coaches";
import { requireTeam } from "@/db/queries";
import { listCoaches } from "@/db/members";
import { getDb } from "@/db";

export default async function SettingsPage({ params }: { params: Promise<{ teamId: string }> }) {
  const team = await requireTeam((await params).teamId);
  const { coaches, openInvites } = await listCoaches(await getDb(), team.id);
  if (team.role !== "head") {
    return (
      <div className="grid gap-10">
        <Coaches teamId={team.id} coaches={coaches} openInvites={0} isHead={false} />
        <LeaveTeam teamId={team.id} teamName={team.name} />
      </div>
    );
  }
  return (
    <div className="grid gap-10">
      <section>
        <h1 className="mb-3 text-2xl font-bold">Settings</h1>
        <ActionForm action={updateTeam.bind(null, team.id)} submit="Save settings" savedMessage="Saved. New games will use these settings.">
          <TeamFields initial={team} />
        </ActionForm>
      </section>
      <Coaches teamId={team.id} coaches={coaches} openInvites={openInvites} isHead />
      <section>
        <h2 className="text-xl font-bold">Delete team</h2>
        <p className="mt-1 mb-2 max-w-prose text-slate">This deletes the roster, contacts, ratings, games and notes for good, for every coach.</p>
        <ConfirmButton label="Delete team" confirm={`Delete ${team.name} for good`} action={deleteTeam.bind(null, team.id)} />
      </section>
    </div>
  );
}

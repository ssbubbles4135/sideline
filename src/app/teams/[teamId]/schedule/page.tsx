import { EventForm } from "@/components/schedule/event-form";
import { ScheduleImporter } from "@/components/schedule/importer";
import { requireTeam } from "@/db/queries";

export default async function AddSchedulePage({ params }: { params: Promise<{ teamId: string }> }) {
  const team = await requireTeam((await params).teamId);
  return (
    <div className="grid gap-10">
      <section>
        <h1 className="text-2xl font-bold">Import a schedule</h1>
        <p className="mt-1 mb-4 max-w-prose text-slate">
          Use a calendar file (.ics) or spreadsheet (.csv) from your league&apos;s website. Importing again updates dates and places without adding duplicates.
        </p>
        <ScheduleImporter teamId={team.id} teamName={team.name} />
      </section>
      <section>
        <h2 className="mb-3 text-xl font-bold">Add one event</h2>
        <EventForm teamId={team.id} />
      </section>
    </div>
  );
}

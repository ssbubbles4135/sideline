import { desc, eq } from "drizzle-orm";
import { addNote } from "@/app/actions";
import { ActionForm } from "@/components/form";
import { NoteItem } from "@/components/note-item";
import { getDb } from "@/db";
import { requireTeam } from "@/db/queries";
import { notes } from "@/db/schema";

export default async function NotesPage({ params }: { params: Promise<{ teamId: string }> }) {
  const team = await requireTeam((await params).teamId);
  const db = await getDb();
  const all = await db.select().from(notes).where(eq(notes.teamId, team.id)).orderBy(desc(notes.createdAt));
  return (
    <div className="grid gap-6">
      <section>
        <h1 className="mb-3 text-2xl font-bold">Notes</h1>
        <ActionForm action={addNote.bind(null, team.id)} submit="Save note" className="grid gap-3" repeat>
          <label className="field">New note<textarea name="body" required rows={4} maxLength={5000} /></label>
        </ActionForm>
      </section>
      <ul className="divide-y divide-line border-y border-line empty:hidden">
        {all.map((note) => (
          <li key={note.id} className="py-4">
            <NoteItem teamId={team.id} note={{ id: note.id, body: note.body, date: note.createdAt.toLocaleDateString("en", { month: "short", day: "numeric" }) }} />
          </li>
        ))}
      </ul>
    </div>
  );
}

import { createPractice } from "@/app/planning-actions";
import { ActionForm } from "@/components/form";
import { FOCUSES } from "@/lib/practice/drills";

export function NewPractice({ teamId, eventId, name }: { teamId: string; eventId: string | null; name: string }) {
  return (
    <ActionForm action={createPractice.bind(null, teamId, eventId)} submit="Build plan" className="grid grid-cols-2 gap-3 *:[button]:col-span-full">
      <label className="field col-span-full">Practice name<input name="name" required maxLength={80} defaultValue={name} autoComplete="off" /></label>
      <label className="field">Work on
        <select name="focus">{FOCUSES.map((focus) => <option key={focus}>{focus}</option>)}</select>
      </label>
      <label className="field">Total minutes<input name="minutes" type="number" inputMode="numeric" min={20} max={150} required defaultValue={60} /></label>
    </ActionForm>
  );
}

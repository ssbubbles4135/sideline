import { addCheckIn } from "@/app/coach-actions";
import { LEVELS, RATED_SKILLS } from "@/lib/ratings";
import { ActionForm } from "./form";

export function CheckInForm({ teamId, playerId }: { teamId: string; playerId: string }) {
  return (
    <ActionForm action={addCheckIn.bind(null, teamId, playerId)} submit="Save check-in" savedMessage="Check-in saved" repeat>
      {RATED_SKILLS.map((skill) => (
        <fieldset key={skill.key}>
          <legend className="mb-1.5 text-sm font-semibold">{skill.label}</legend>
          <div className="grid grid-cols-4 overflow-hidden rounded-lg border border-slate/60 bg-white">
            {LEVELS.map((level, i) => (
              <label key={level} className="grid min-h-12 cursor-pointer place-items-center border-l border-line px-1 text-center text-sm leading-tight font-semibold first:border-l-0 has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-royal">
                <input type="radio" name={skill.key} value={i + 1} className="sr-only" />{level}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <label className="field">Note<textarea name="note" rows={3} maxLength={1000} /></label>
    </ActionForm>
  );
}

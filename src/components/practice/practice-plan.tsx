"use client";

import { useState } from "react";
import { deletePractice, savePractice } from "@/app/planning-actions";
import { ConfirmButton } from "@/components/form";
import { useAutosave, useOfflineCopy } from "@/components/hooks";
import { useHydrated } from "@/components/local-date";
import { SaveNote } from "@/components/save-status";
import { uuid } from "@/lib/id";
import { DRILLS, SKILLS, type Skill } from "@/lib/practice/drills";
import { blocksSchema, runSchema, startRun, toBlock, totalMinutes, type Block, type Run } from "@/lib/practice/plan";
import { Runner } from "./runner";

type Plan = { name: string; blocks: Block[] };
type Props = { teamId: string; practiceId: string; initial: Plan };

function readRun(key: string): Run | null {
  try {
    const parsed = runSchema.safeParse(JSON.parse(localStorage.getItem(key) ?? "null"));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function writeRun(key: string, run: Run | null) {
  try {
    if (run) localStorage.setItem(key, JSON.stringify(run));
    else localStorage.removeItem(key);
  } catch (error) {
    console.warn("Could not save practice progress on this device", error);
  }
}

export function PracticePlan(props: Props) {
  // Progress is read from this device, so wait until we're running on it.
  return useHydrated() ? <Practice {...props} /> : <h1 className="text-2xl font-bold">{props.initial.name}</h1>;
}

function Practice({ teamId, practiceId, initial }: Props) {
  const key = `sideline:practice:${practiceId}`;
  const [plan, setPlan] = useState(initial);
  const [run, setRunState] = useState(() => readRun(key));
  const problem = !plan.name.trim() ? "Give this practice a name to save it."
    : blocksSchema.safeParse(plan.blocks).success ? undefined : "Give every activity a name and 1 to 120 minutes to save.";
  const status = useAutosave(plan, (value) => savePractice(teamId, practiceId, value), !problem);
  useOfflineCopy(`/teams/${teamId}/practice/${practiceId}`, status === "saved");

  function setRun(next: Run | null) {
    writeRun(key, next);
    setRunState(next);
  }
  const setBlocks = (blocks: Block[]) => setPlan({ ...plan, blocks });

  if (run && plan.blocks[run.index]) return <Runner name={plan.name} blocks={plan.blocks} run={run} setRun={setRun} />;
  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <label className="field">Practice name
          <input value={plan.name} maxLength={80} autoComplete="off" onChange={(e) => setPlan({ ...plan, name: e.target.value })} />
        </label>
        <div className="flex items-baseline justify-between gap-4">
          <p><span className="type-number text-3xl">{totalMinutes(plan.blocks) || 0}</span> minutes in total</p>
          <SaveNote status={status} problem={problem} />
        </div>
        <button type="button" className="btn btn-primary min-h-14 text-lg" disabled={plan.blocks.length === 0 || Boolean(problem)} onClick={() => setRun(startRun(Date.now()))}>
          Start practice
        </button>
      </div>
      <ol className="divide-y divide-line border-y border-line empty:hidden">
        {plan.blocks.map((block, index) => (
          <BlockRow
            key={block.id} block={block} first={index === 0} last={index === plan.blocks.length - 1}
            onChange={(next) => setBlocks(plan.blocks.map((b) => (b.id === block.id ? next : b)))}
            onRemove={() => setBlocks(plan.blocks.filter((b) => b.id !== block.id))}
            onMove={(by) => {
              const blocks = [...plan.blocks];
              blocks.splice(index, 1);
              blocks.splice(index + by, 0, block);
              setBlocks(blocks);
            }}
          />
        ))}
      </ol>
      <AddActivity full={plan.blocks.length >= 30} onAdd={(block) => setBlocks([...plan.blocks, block])} />
      <div className="justify-self-center">
        <ConfirmButton label="Delete practice" confirm="Delete practice for good" action={deletePractice.bind(null, teamId, practiceId)} />
      </div>
    </div>
  );
}

function BlockRow({ block, first, last, onChange, onRemove, onMove }: {
  block: Block; first: boolean; last: boolean; onChange: (b: Block) => void; onRemove: () => void; onMove: (by: -1 | 1) => void;
}) {
  const name = block.title || "this activity";
  return (
    <li className="py-3">
      <div className="grid grid-cols-[1fr_5.5rem] gap-3">
        <label className="field">Activity<input value={block.title} maxLength={80} autoComplete="off" onChange={(e) => onChange({ ...block, title: e.target.value })} /></label>
        <label className="field">Minutes
          <input type="number" inputMode="numeric" min={1} max={120} value={block.minutes || ""} onChange={(e) => onChange({ ...block, minutes: Math.trunc(Number(e.target.value)) })} />
        </label>
      </div>
      <details className="mt-1">
        <summary className="btn-text cursor-pointer text-sm">Coaching notes</summary>
        <textarea aria-label={`Coaching notes for ${name}`} className="input" rows={6} maxLength={2000} value={block.notes} onChange={(e) => onChange({ ...block, notes: e.target.value })} />
      </details>
      <div className="flex gap-5 text-sm">
        <button type="button" className="btn-text disabled:text-slate disabled:no-underline" disabled={first} aria-label={`Move ${name} up`} onClick={() => onMove(-1)}>Move up</button>
        <button type="button" className="btn-text disabled:text-slate disabled:no-underline" disabled={last} aria-label={`Move ${name} down`} onClick={() => onMove(1)}>Move down</button>
        <button type="button" className="btn-text" aria-label={`Remove ${name}`} onClick={onRemove}>Remove</button>
      </div>
    </li>
  );
}

function AddActivity({ full, onAdd }: { full: boolean; onAdd: (block: Block) => void }) {
  const [skill, setSkill] = useState<Skill>("Dribbling");
  if (full) return <p className="text-slate">A practice can have up to 30 activities.</p>;
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">Add an activity</h2>
      <label className="field">Drills for
        <select value={skill} onChange={(e) => setSkill(e.target.value as Skill)}>{SKILLS.map((s) => <option key={s}>{s}</option>)}</select>
      </label>
      <ul className="my-3 divide-y divide-line border-y border-line">
        {DRILLS.filter((d) => d.skill === skill).map((drill) => (
          <li key={drill.id} className="grid grid-cols-[1fr_auto] items-start gap-3 py-2">
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">{drill.name}<span className="type-number text-lg text-slate">{drill.minutes} min</span></summary>
              <p className="max-w-prose pb-2 whitespace-pre-line text-slate">{drill.notes}</p>
            </details>
            <button type="button" className="btn btn-plain px-4" aria-label={`Add ${drill.name}`} onClick={() => onAdd(toBlock(drill, uuid()))}>Add</button>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-plain w-full" onClick={() => onAdd({ id: uuid(), title: "New activity", minutes: 10, notes: "" })}>Add your own activity</button>
    </section>
  );
}

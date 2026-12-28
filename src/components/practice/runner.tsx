"use client";

import { useEffect } from "react";
import { useNow, useWakeLock } from "@/components/hooks";
import { clock, countdown } from "@/lib/format";
import { elapsedMs, moveRun, pauseRun, resumeRun, type Block, type Run } from "@/lib/practice/plan";

export function Runner({ name, blocks, run, setRun }: { name: string; blocks: Block[]; run: Run; setRun: (run: Run | null) => void }) {
  const paused = run.startedAt === null;
  const now = useNow(!paused);
  useWakeLock(!paused);
  const block = blocks[run.index]!;
  const next = blocks[run.index + 1];
  const left = block.minutes * 60_000 - elapsedMs(run, now ?? run.startedAt ?? 0);
  const over = left <= 0;

  useEffect(() => {
    if (over) navigator.vibrate?.([200, 100, 200]);
  }, [over, run.index]);

  const go = (index: number) => setRun(moveRun(run, index, Date.now()));
  return (
    <div className="grid gap-5">
      <div className="flex items-center justify-between gap-4">
        <p className="min-w-0 font-semibold break-words">{name}</p>
        <p className="shrink-0 text-slate">Activity {run.index + 1} of {blocks.length}</p>
      </div>
      <section className="overflow-hidden rounded-md bg-ink text-white" aria-label="Current activity">
        <p aria-live="polite" className={`px-4 py-2.5 text-lg font-bold ${over ? "bg-bib text-ink" : ""}`}>
          {over ? (next ? `Time for ${next.title}` : "Time to finish") : paused ? "Paused" : "Time left"}
        </p>
        <p role="timer" className="type-number px-4 text-center text-[7rem] leading-none sm:text-[9rem]">{over ? `+${clock(-left)}` : countdown(left)}</p>
        <div className="grid grid-cols-3 gap-2 p-4">
          <button type="button" className="btn border border-white/50 px-2 focus-visible:outline-bib" disabled={run.index === 0} onClick={() => go(run.index - 1)}>Back</button>
          <button type="button" className="btn border border-white/50 px-2 focus-visible:outline-bib" onClick={() => setRun(paused ? resumeRun(run, Date.now()) : pauseRun(run, Date.now()))}>{paused ? "Resume" : "Pause"}</button>
          {next
            ? <button type="button" className="btn bg-white px-2 text-ink focus-visible:outline-bib" onClick={() => go(run.index + 1)}>Next</button>
            : <button type="button" className="btn bg-white px-2 text-ink focus-visible:outline-bib" onClick={() => setRun(null)}>Finish</button>}
        </div>
      </section>
      <section>
        <h1 className="text-2xl font-bold break-words">{block.title}</h1>
        {block.notes && <p className="mt-2 max-w-prose text-lg whitespace-pre-line">{block.notes}</p>}
      </section>
      {next && <p className="border-t border-line pt-4">Next: <span className="font-semibold">{next.title}</span>, {next.minutes} min</p>}
      {next && <button type="button" className="btn-text justify-self-center" onClick={() => setRun(null)}>Stop and edit plan</button>}
    </div>
  );
}

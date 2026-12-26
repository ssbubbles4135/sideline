"use client";

import { useState } from "react";
import { DEFAULTS, FORMATS, type Format } from "@/lib/game/formats";

type Values = { name: string; format: Format; halfMinutes: number; subMinutes: number };

/** Choosing a format fills in typical timings, which the coach can then change. */
export function TeamFields({ initial }: { initial?: Values }) {
  const [format, setFormat] = useState<Format>(initial?.format ?? "8v8");
  const [half, setHalf] = useState(String(initial?.halfMinutes ?? DEFAULTS["8v8"].halfMinutes));
  const [sub, setSub] = useState(String(initial?.subMinutes ?? DEFAULTS["8v8"].subMinutes));

  return (
    <>
      <label className="field">Team name
        <input name="name" required maxLength={60} defaultValue={initial?.name} autoComplete="off" />
      </label>
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">League format</legend>
        <div className="grid grid-cols-5 overflow-hidden rounded-lg border border-slate/60 bg-white">
          {FORMATS.map((option) => (
            <label key={option} className="type-number grid min-h-12 cursor-pointer place-items-center border-l border-line text-lg first:border-l-0 has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-bib">
              <input
                type="radio" name="format" value={option} checked={format === option} className="sr-only"
                onChange={() => {
                  setFormat(option);
                  setHalf(String(DEFAULTS[option].halfMinutes));
                  setSub(String(DEFAULTS[option].subMinutes));
                }}
              />
              {option}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <label className="field">Minutes per half
          <input name="halfMinutes" type="number" inputMode="numeric" min={5} max={60} required value={half} onChange={(e) => setHalf(e.target.value)} />
        </label>
        <label className="field">Minutes between subs
          <input name="subMinutes" type="number" inputMode="numeric" min={2} max={45} required value={sub} onChange={(e) => setSub(e.target.value)} />
        </label>
      </div>
    </>
  );
}

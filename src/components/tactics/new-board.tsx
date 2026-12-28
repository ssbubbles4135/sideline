"use client";

import { useState } from "react";
import { createBoard } from "@/app/planning-actions";
import { ActionForm } from "@/components/form";
import { FORMATIONS, FORMATS, type Format } from "@/lib/game/formats";
import { PLAYS } from "@/lib/tactics/board";

export function NewBoard({ teamId, teamFormat }: { teamId: string; teamFormat: Format }) {
  const [format, setFormat] = useState(teamFormat);
  return (
    <ActionForm action={createBoard.bind(null, teamId)} submit="Create tactic" className="grid grid-cols-2 gap-3 *:[button]:col-span-full">
      <label className="field col-span-full">Name<input name="name" required maxLength={60} autoComplete="off" /></label>
      <label className="field col-span-full">Start from
        <select name="play">{PLAYS.map((play) => <option key={play}>{play}</option>)}</select>
      </label>
      <label className="field">Format
        <select name="format" value={format} onChange={(e) => setFormat(e.target.value as Format)}>{FORMATS.map((f) => <option key={f}>{f}</option>)}</select>
      </label>
      <label className="field">Formation
        <select name="formation" key={format}>{FORMATIONS[format].map((f) => <option key={f}>{f}</option>)}</select>
      </label>
    </ActionForm>
  );
}

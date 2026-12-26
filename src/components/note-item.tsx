"use client";

import { useState } from "react";
import { removeNote, updateNote } from "@/app/actions";
import { ActionForm, ConfirmButton } from "./form";

export function NoteItem({ teamId, note }: { teamId: string; note: { id: string; body: string; date: string } }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <ActionForm action={updateNote.bind(null, teamId, note.id)} submit="Save note" className="grid gap-3" onSaved={() => setEditing(false)}>
        <label className="field">Edit note<textarea name="body" required rows={5} maxLength={5000} defaultValue={note.body} autoFocus /></label>
      </ActionForm>
    );
  }
  return (
    <>
      <p className="max-w-prose whitespace-pre-wrap break-words">{note.body}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-5">
        <span className="text-sm text-slate">{note.date}</span>
        <button type="button" className="btn-text" onClick={() => setEditing(true)}>Edit</button>
        <ConfirmButton label="Delete" confirm="Delete note" action={removeNote.bind(null, teamId, note.id)} />
      </div>
    </>
  );
}

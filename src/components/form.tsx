"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import type { FormState } from "@/app/actions";

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submit: string;
  children: React.ReactNode;
  className?: string;
  /** Clear the form and return to its first field after saving, for quick repeat entry. */
  repeat?: boolean;
  savedMessage?: string;
  onSaved?: () => void;
};

export function ActionForm({ action, submit, children, className = "grid gap-4", repeat, savedMessage, onSaved }: Props) {
  const [state, dispatch, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  const savedAt = state.savedAt;

  useEffect(() => {
    if (!savedAt) return;
    if (repeat) {
      ref.current?.reset();
      ref.current?.querySelector<HTMLElement>("input, textarea")?.focus();
    }
    onSaved?.();
    // Runs once per save; the callback itself may change on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedAt]);

  return (
    <form
      ref={ref}
      className={className}
      // Submitting by hand keeps what was typed when there is an error.
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(() => dispatch(form));
      }}
    >
      {children}
      <button className="btn btn-primary" disabled={pending}>{submit}</button>
      <p aria-live="polite" className="col-span-full text-sm font-semibold empty:hidden">
        {state.error ? <span className="text-off">{state.error}</span> : savedAt && !pending ? savedMessage : null}
      </p>
    </form>
  );
}

/** Asks for a second tap before doing something that cannot be undone. */
export function ConfirmButton({ label, confirm, action, className = "btn-text" }: {
  label: string; confirm: string; action: () => Promise<void>; className?: string;
}) {
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  if (!asking) return <button type="button" className={className} onClick={() => setAsking(true)}>{label}</button>;
  return (
    <span className="flex flex-wrap items-center gap-2">
      <button
        type="button" autoFocus className="btn btn-danger" disabled={pending}
        onClick={() => { setPending(true); startTransition(async () => { await action(); setPending(false); setAsking(false); }); }}
      >
        {confirm}
      </button>
      <button type="button" className="btn btn-plain" onClick={() => setAsking(false)}>Keep</button>
    </span>
  );
}

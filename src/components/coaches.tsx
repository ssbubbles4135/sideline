"use client";

import { useState, useTransition } from "react";
import { cancelInvites, inviteCoach, leaveTeam, removeCoach } from "@/app/coach-actions";
import { ConfirmButton } from "./form";

type Coach = { id: string; name: string; email: string; role: "head" | "assistant" };

export function Coaches({ teamId, coaches, openInvites, isHead }: { teamId: string; coaches: Coach[]; openInvites: number; isHead: boolean }) {
  const [link, setLink] = useState<string>();
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">Coaches</h2>
      <ul className="divide-y divide-line border-y border-line">
        {coaches.map((coach) => (
          <li key={coach.id} className="flex flex-wrap items-center justify-between gap-x-4 py-3">
            <p className="min-w-0"><span className="font-semibold break-words">{coach.name}</span><span className="block text-sm break-all text-slate">{coach.role === "head" ? "Head coach" : "Assistant coach"}, {coach.email}</span></p>
            {isHead && coach.role === "assistant" && <ConfirmButton label="Remove" confirm={`Remove ${coach.name}`} action={removeCoach.bind(null, teamId, coach.id)} />}
          </li>
        ))}
      </ul>
      {isHead && (
        <div className="mt-4 grid gap-3">
          <p className="max-w-prose text-slate">Assistants can do everything except change these settings, invite coaches or delete the team. They can see family contacts and ratings.</p>
          {link && (
            <div className="grid grid-cols-[1fr_auto] items-end gap-3">
              <label className="field">Invite link<input readOnly value={link} onFocus={(e) => e.target.select()} /></label>
              <button type="button" className="btn btn-plain" onClick={() => navigator.clipboard.writeText(link).then(() => setMessage("Copied."), () => setMessage("Couldn't copy. Select the link and copy it."))}>Copy</button>
              <p className="col-span-full text-sm text-slate">Works once, for 7 days. Send it only to the person you&apos;re inviting. You won&apos;t see it again after leaving this page.</p>
            </div>
          )}
          <p aria-live="polite" className="font-semibold empty:hidden">{message}</p>
          <button
            type="button" className="btn btn-primary" disabled={pending}
            onClick={() => startTransition(async () => { const path = await inviteCoach(teamId); setLink(window.location.origin + path); setMessage(""); })}
          >
            {link ? "Create another link" : "Invite an assistant coach"}
          </button>
          {openInvites > 0 && (
            <ConfirmButton
              label={`Cancel ${openInvites} unused ${openInvites === 1 ? "link" : "links"}`} confirm="Cancel unused links"
              action={async () => { await cancelInvites(teamId); setLink(undefined); setMessage(""); }}
            />
          )}
        </div>
      )}
    </section>
  );
}

export function LeaveTeam({ teamId, teamName }: { teamId: string; teamName: string }) {
  return (
    <section>
      <h2 className="text-xl font-bold">Leave team</h2>
      <p className="mt-1 mb-2 text-slate">You&apos;ll need a new invite to come back.</p>
      <ConfirmButton label="Leave team" confirm={`Leave ${teamName}`} action={leaveTeam.bind(null, teamId)} />
    </section>
  );
}

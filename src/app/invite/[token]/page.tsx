import type { Metadata } from "next";
import Link from "next/link";
import { joinTeam } from "@/app/coach-actions";
import { AuthShell } from "@/components/auth/shell";
import { getDb } from "@/db";
import { findInvite } from "@/db/members";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Join a team", referrer: "no-referrer" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await requireUser(`/invite/${encodeURIComponent(token)}`);
  const invite = await findInvite(await getDb(), token);
  if (!invite) {
    return (
      <AuthShell title="This invite doesn't work">
        <p className="text-slate">It may have expired or been used already. Ask the head coach for a new link.</p>
        <Link href="/" className="btn btn-primary mt-4">See your teams</Link>
      </AuthShell>
    );
  }
  return (
    <AuthShell title={`Join ${invite.teamName}`}>
      <p className="mb-4 text-slate">You&apos;ll be an assistant coach, signed in as {user.name}. You&apos;ll be able to run games and practices and see the roster, family contacts and ratings.</p>
      <form action={joinTeam.bind(null, token)}><button className="btn btn-primary w-full">Join team</button></form>
    </AuthShell>
  );
}

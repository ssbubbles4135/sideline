import type { Metadata } from "next";
import Link from "next/link";
import { ChangePasswordForm, SignOutButton } from "@/components/auth/forms";
import { AuthShell } from "@/components/auth/shell";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountPage() {
  const user = await requireUser("/account");
  return (
    <AuthShell title="Your account">
      <div className="grid gap-9">
        <div className="grid gap-4">
          <p><span className="block font-semibold">{user.name}</span><span className="break-all text-slate">{user.email}</span></p>
          <SignOutButton />
          <Link href="/" className="btn-text justify-self-start">Your teams</Link>
        </div>
        <section><h2 className="mb-3 text-xl font-bold">Change password</h2><ChangePasswordForm /></section>
      </div>
    </AuthShell>
  );
}

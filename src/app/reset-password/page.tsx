import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "@/components/auth/forms";
import { AuthShell } from "@/components/auth/shell";

export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return (
    <AuthShell title="Choose a new password">
      {typeof token === "string" ? <ResetForm token={token} /> : (
        <>
          <p className="text-slate">This link has expired or was already used.</p>
          <Link href="/forgot-password" className="btn btn-primary mt-4">Get a new link</Link>
        </>
      )}
    </AuthShell>
  );
}

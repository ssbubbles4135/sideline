import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/auth/forms";
import { AuthShell } from "@/components/auth/shell";
import { safeNext } from "@/lib/auth/next-path";
import { getUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const next = safeNext((await searchParams).next);
  if (await getUser()) redirect(next);
  return <AuthShell title="Create an account"><SignUpForm next={next} /></AuthShell>;
}

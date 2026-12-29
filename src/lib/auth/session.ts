import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getAuth } from "./server";

export type User = { id: string; name: string; email: string };

/** The signed-in coach, or null. */
export const getUser = cache(async (): Promise<User | null> => {
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: await headers() });
  return session ? { id: session.user.id, name: session.user.name, email: session.user.email } : null;
});

export async function requireUser(next?: string): Promise<User> {
  return (await getUser()) ?? redirect(next ? `/sign-in?next=${encodeURIComponent(next)}` : "/sign-in");
}

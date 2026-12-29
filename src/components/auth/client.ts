"use client";

import { createAuthClient } from "better-auth/client";

export const authClient = createAuthClient();

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don't match an account.",
  USER_ALREADY_EXISTS: "There's already an account with this email. Sign in instead.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "There's already an account with this email. Sign in instead.",
  PASSWORD_TOO_SHORT: "Use at least 10 characters for your password.",
  PASSWORD_TOO_LONG: "Use a shorter password.",
  INVALID_EMAIL: "Check the email address.",
  INVALID_PASSWORD: "Your current password isn't right.",
  INVALID_TOKEN: "This link has expired or was already used. Ask for a new one.",
};

export function explain(error: { code?: string; status: number }): string {
  if (error.status === 429) return "Too many tries. Wait a minute, then try again.";
  return (error.code && MESSAGES[error.code]) || "That didn't work. Check your connection and try again.";
}

/** A full page load, so nothing from the last session stays in memory. */
export const goTo = (path: string) => window.location.assign(path);

/** Clear saved pages, which can hold family details, then leave. Unsent game events stay. */
export async function signOut() {
  const { error } = await authClient.signOut();
  if (error) return explain(error);
  if ("caches" in window) await caches.delete("sideline-v1").catch(() => {});
  goTo("/sign-in");
}

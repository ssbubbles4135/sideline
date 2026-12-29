"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient, explain, goTo, signOut } from "./client";

type Result = { error: { code?: string; status: number } | null };

/** Shared shell: sends the form, then shows a message or moves on. */
function AuthForm({ submit, send, onDone, done, children }: {
  submit: string; send: (values: Record<string, string>) => Promise<Result>; onDone?: () => void; done?: string; children: React.ReactNode;
}) {
  const [error, setError] = useState<string>();
  const [state, setState] = useState<"ready" | "sending" | "done">("ready");
  return (
    <form
      // Posting is only a fallback before the page is ready. It keeps passwords out of the address bar.
      method="post" className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        setState("sending");
        setError(undefined);
        const result = await send(Object.fromEntries(new FormData(form)) as Record<string, string>).catch((): Result => ({ error: { status: 0 } }));
        if (result.error) {
          setError(explain(result.error));
          return setState("ready");
        }
        setState("done");
        form.reset();
        onDone?.();
      }}
    >
      {children}
      <button className="btn btn-primary" disabled={state === "sending"}>{submit}</button>
      <p aria-live="polite" className="font-semibold empty:hidden">{error ? <span className="text-off">{error}</span> : state === "done" ? done : null}</p>
    </form>
  );
}

const Email = () => <label className="field">Email<input name="email" type="email" required autoComplete="email" /></label>;
const Password = ({ name = "password", label = "Password", fresh = false }: { name?: string; label?: string; fresh?: boolean }) => (
  <label className="field">{label}
    <input name={name} type="password" required minLength={fresh ? 10 : undefined} maxLength={128} autoComplete={fresh ? "new-password" : "current-password"} />
    {fresh && <span className="font-normal text-slate">At least 10 characters</span>}
  </label>
);

export function SignInForm({ next }: { next: string }) {
  return (
    <>
      <AuthForm submit="Sign in" send={({ email, password }) => authClient.signIn.email({ email: email!, password: password! })} onDone={() => goTo(next)}>
        <Email /><Password />
      </AuthForm>
      <div className="mt-4 flex flex-wrap justify-between gap-x-6">
        <Link href={`/sign-up?next=${encodeURIComponent(next)}`} className="btn-text">Create an account</Link>
        <Link href="/forgot-password" className="btn-text">Forgot your password?</Link>
      </div>
    </>
  );
}

export function SignUpForm({ next }: { next: string }) {
  return (
    <>
      <AuthForm submit="Create account" send={({ name, email, password }) => authClient.signUp.email({ name: name!.trim(), email: email!, password: password! })} onDone={() => goTo(next)}>
        <label className="field">Your name<input name="name" required maxLength={60} pattern=".*\S.*" autoComplete="name" /></label>
        <Email /><Password fresh />
      </AuthForm>
      <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className="btn-text mt-4">I already have an account</Link>
    </>
  );
}

export function ForgotForm() {
  return (
    <AuthForm submit="Get reset link" done="If that email has an account, a reset link is ready. Ask whoever runs this app for it." send={({ email }) => authClient.requestPasswordReset({ email: email!, redirectTo: "/reset-password" })}>
      <Email />
    </AuthForm>
  );
}

export function ResetForm({ token }: { token: string }) {
  return (
    <AuthForm submit="Save new password" send={({ password }) => authClient.resetPassword({ newPassword: password!, token })} onDone={() => goTo("/sign-in")}>
      <Password label="New password" fresh />
    </AuthForm>
  );
}

export function ChangePasswordForm() {
  return (
    <AuthForm
      submit="Change password" done="Password changed. Other devices were signed out."
      send={({ current, password }) => authClient.changePassword({ currentPassword: current!, newPassword: password!, revokeOtherSessions: true })}
    >
      <Password name="current" label="Current password" /><Password label="New password" fresh />
    </AuthForm>
  );
}

export function SignOutButton() {
  const [error, setError] = useState<string>();
  return (
    <>
      <button type="button" className="btn btn-plain" onClick={async () => setError(await signOut())}>Sign out</button>
      {error && <p role="alert" className="font-semibold text-off">{error}</p>}
    </>
  );
}

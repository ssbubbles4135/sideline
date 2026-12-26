import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <h1 className="type-wide text-3xl">This page isn&apos;t here</h1>
      <p className="mt-2 text-slate">The team or game may have been deleted.</p>
      <Link href="/" className="btn btn-primary mt-6">See your teams</Link>
    </main>
  );
}

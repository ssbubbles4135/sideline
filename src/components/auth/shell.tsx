export function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <header className="bg-ink px-4 py-4 text-white"><p className="type-wide mx-auto max-w-md text-2xl">Sideline</p></header>
      <main className="mx-auto max-w-md px-4 py-8">
        <h1 className="mb-5 text-2xl font-bold break-words">{title}</h1>
        {children}
      </main>
    </>
  );
}

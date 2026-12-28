import type { SaveStatus } from "./hooks";

const TEXT: Record<SaveStatus, string> = { saved: "Saved", saving: "Saving", failed: "Not saved yet. Trying again." };

export function SaveNote({ status, problem }: { status: SaveStatus; problem?: string }) {
  return <p role="status" className={`text-sm font-semibold ${problem || status === "failed" ? "text-off" : "text-slate"}`}>{problem ?? TEXT[status]}</p>;
}

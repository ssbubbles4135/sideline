import { uuid } from "@/lib/id";
import { gameEventSchema, mergeEvents, type EventBody, type GameEvent } from "./events";

export type SyncStatus = "saved" | "saving" | "offline" | "missing" | "signed-out";
export type Snapshot = { events: GameEvent[]; sync: SyncStatus };

const RETRY_MS = 10_000;

/**
 * Keeps a game on the device first and the server second. Every tap is written
 * to local storage before it is sent, so a refresh or lost signal loses nothing.
 */
export class GameStore {
  private readonly key: string;
  private readonly serverSnapshot: Snapshot;
  private snapshot: Snapshot | undefined;
  private readonly saved: Set<string>;
  private readonly listeners = new Set<() => void>();
  private sending = false;

  constructor(private readonly gameId: string, initial: GameEvent[]) {
    this.key = `sideline:game:${gameId}`;
    this.serverSnapshot = { events: initial, sync: "saved" };
    this.saved = new Set(initial.map((e) => e.id));
  }

  getServerSnapshot = () => this.serverSnapshot;

  getSnapshot = (): Snapshot => {
    this.snapshot ??= { events: mergeEvents(this.serverSnapshot.events, this.readDevice()), sync: "saved" };
    return this.snapshot;
  };

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    const retry = () => void this.send();
    const timer = setInterval(retry, RETRY_MS);
    window.addEventListener("online", retry);
    retry();
    return () => {
      this.listeners.delete(listener);
      clearInterval(timer);
      window.removeEventListener("online", retry);
    };
  };

  add = (body: EventBody) => {
    const { events } = this.getSnapshot();
    const last = events.at(-1);
    const event: GameEvent = { id: uuid(), seq: last ? last.seq + 1 : 0, at: Date.now(), body };
    const next = [...events, event];
    this.writeDevice(next);
    this.update({ events: next });
    void this.send();
  };

  private async send() {
    const pending = this.getSnapshot().events.filter((e) => !this.saved.has(e.id));
    if (this.sending || pending.length === 0) return;
    this.sending = true;
    this.update({ sync: "saving" });
    let sync: SyncStatus = "offline";
    try {
      const response = await fetch(`/api/games/${this.gameId}/events`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ events: pending }),
        signal: AbortSignal.timeout(RETRY_MS),
      });
      if (response.ok) {
        for (const event of pending) this.saved.add(event.id);
        sync = "saved";
      } else if (response.status === 404) {
        sync = "missing";
      } else if (response.status === 401) {
        sync = "signed-out";
      }
    } catch {
      // No connection. The events stay on the device and are sent again later.
    }
    this.sending = false;
    this.update({ sync });
    // Send anything that was added while this request was in progress.
    if (sync === "saved") void this.send();
  }

  private update(change: Partial<Snapshot>) {
    this.snapshot = { ...this.getSnapshot(), ...change };
    for (const listener of this.listeners) listener();
  }

  private readDevice(): GameEvent[] {
    try {
      const parsed = gameEventSchema.array().safeParse(JSON.parse(localStorage.getItem(this.key) ?? "[]"));
      return parsed.success ? parsed.data : [];
    } catch {
      return [];
    }
  }

  private writeDevice(events: GameEvent[]) {
    try {
      localStorage.setItem(this.key, JSON.stringify(events));
    } catch (error) {
      console.warn("Could not save the game on this device", error);
    }
  }
}

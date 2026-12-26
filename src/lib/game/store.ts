import { gameEventSchema, mergeEvents, type EventBody, type GameEvent } from "./events";

export type SyncStatus = "saved" | "saving" | "offline" | "missing";
export type Snapshot = { events: GameEvent[]; sync: SyncStatus };

const RETRY_MS = 10_000;

/** randomUUID needs HTTPS, which is not there when testing on a phone over Wi-Fi. */
function uuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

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

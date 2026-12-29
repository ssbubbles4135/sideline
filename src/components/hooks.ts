"use client";

import { useEffect, useRef, useState } from "react";

/** Current time, refreshed twice a second while `active`. Undefined until the page is live. */
export function useNow(active: boolean): number | undefined {
  const [now, setNow] = useState<number>();
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = active ? setInterval(tick, 500) : undefined;
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [active]);
  return now;
}

/** Stop the phone going to sleep while the clock is running. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let stopped = false;
    const request = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (stopped) void next.release();
        else lock = next;
      } catch {
        // Refused, for example on low battery. The clock is still right without it.
      }
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, [active]);
}

/** Save this page and its files so it can reload without a connection. Copies again each time `ready` turns true. */
export function useOfflineCopy(path: string, ready = true) {
  useEffect(() => {
    if (!ready || process.env.NODE_ENV !== "production" || !("caches" in window)) return;
    const files = performance.getEntriesByType("resource").map((e) => e.name)
      .filter((name) => new URL(name).pathname.startsWith("/_next/static/"));
    caches.open("sideline-v1")
      .then((cache) => Promise.allSettled([path, ...new Set(files)].map(async (url) => {
        const response = await fetch(url);
        // A redirect means the session ended, and this is the sign-in page.
        if (response.ok && !response.redirected) await cache.put(url, response);
      })))
      .catch((error) => console.warn("Offline reload is unavailable", error));
  }, [path, ready]);
}

export type SaveStatus = "saved" | "saving" | "failed";

/**
 * Save a value shortly after it stops changing, and keep trying if that fails.
 * `value` must be replaced, not changed in place. Nothing is saved while `valid` is false.
 */
export function useAutosave<T>(value: T, save: (value: T) => Promise<boolean>, valid = true): SaveStatus {
  const [saved, setSaved] = useState(value);
  const [failures, setFailures] = useState(0);
  const dirty = value !== saved;
  const latest = useRef({ value, save, pending: false });
  useEffect(() => { latest.current = { value, save, pending: dirty && valid }; });

  useEffect(() => {
    if (!dirty || !valid) return;
    const timer = setTimeout(async () => {
      const ok = await latest.current.save(value).catch(() => false);
      if (ok) { setSaved(value); setFailures(0); } else setFailures((n) => n + 1);
    }, failures ? 5000 : 600);
    return () => clearTimeout(timer);
  }, [value, dirty, valid, failures]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (latest.current.pending) event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      // Moving to another page in the app: save what's left straight away.
      const { pending, value: last, save: send } = latest.current;
      if (pending) void send(last).catch(() => {});
    };
  }, []);

  return !dirty ? "saved" : failures ? "failed" : "saving";
}

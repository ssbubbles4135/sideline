"use client";

import { useEffect, useState } from "react";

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

/** Save this page and its files so it can reload without a connection. */
export function useOfflineCopy(path: string) {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("caches" in window)) return;
    const files = performance.getEntriesByType("resource").map((e) => e.name)
      .filter((name) => new URL(name).pathname.startsWith("/_next/static/"));
    caches.open("sideline-v1")
      .then((cache) => Promise.allSettled([path, ...new Set(files)].map((url) => cache.add(url))))
      .catch((error) => console.warn("Offline reload is unavailable", error));
  }, [path]);
}

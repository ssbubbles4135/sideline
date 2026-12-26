"use client";

import { useEffect } from "react";

/** Lets an open game reload without a connection. Production only, to keep dev reloads fresh. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch((error) => console.warn("Offline reload is unavailable", error));
  }, []);
  return null;
}

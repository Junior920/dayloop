"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

const REFRESH_INTERVAL = 15000;

export default function TicketRefresh({ automatic = true }: { automatic?: boolean } = {}) {
  const router = useRouter();
  const [busy, start] = useTransition();

  const lastRefresh = useRef(0);

  useEffect(() => {
    if (!automatic) return;
    if (!lastRefresh.current) {
      lastRefresh.current = Date.now();
    }

    function check() {
      if (document.hidden || !navigator.onLine || busy) return;

      if (Date.now() - lastRefresh.current < REFRESH_INTERVAL) {
        return;
      }

      if (document.querySelector("dialog[open]")) {
        return;
      }

      const focused = document.activeElement;

      if (
        focused instanceof HTMLElement &&
        focused.matches(
          "input, textarea, select, [contenteditable='true']"
        )
      ) {
        return;
      }

      lastRefresh.current = Date.now();

      start(() => router.refresh());
    }

    function reconnect() {
      lastRefresh.current = 0;
      check();
    }

    window.addEventListener("online", reconnect);
    const timer = window.setInterval(check, REFRESH_INTERVAL);

    document.addEventListener("visibilitychange", check);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", reconnect);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router, busy, automatic]);

  function refresh() {
    if (busy) return;

    lastRefresh.current = Date.now();

    start(() => router.refresh());
  }

  return (
    <button
      type="button"
      disabled={busy}
      aria-busy={busy}
      className="min-h-11 px-2 underline"
      onClick={refresh}
    >
      {busy ? "Updating…" : "Refresh"}
    </button>
  );
}

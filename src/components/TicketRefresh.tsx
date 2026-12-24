"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

const REFRESH_INTERVAL = 15000;

export default function TicketRefresh() {
  const router = useRouter();
  const [busy, start] = useTransition();

  const lastRefresh = useRef(0);

  useEffect(() => {
    if (!lastRefresh.current) {
      lastRefresh.current = Date.now();
    }

    function check() {
      if (document.hidden || busy) return;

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

    const timer = window.setInterval(check, REFRESH_INTERVAL);

    document.addEventListener("visibilitychange", check);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router, busy]);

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
      className="underline"
      onClick={refresh}
    >
      {busy ? "Updating…" : "Refresh"}
    </button>
  );
}
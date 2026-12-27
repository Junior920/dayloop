"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore, useTransition } from "react";
import "./visit-tools.css";

function subscribeConnection(update: () => void) {
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  return () => {
    window.removeEventListener("online", update);
    window.removeEventListener("offline", update);
  };
}

const isOffline = () => navigator.onLine === false;
const serverOffline = () => false;

const REFRESH_INTERVAL = 15000;

export default function TicketRefresh({ automatic = true }: { automatic?: boolean } = {}) {
  const router = useRouter();
  const offline = useSyncExternalStore(subscribeConnection, isOffline, serverOffline);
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
    if (busy || offline) return;

    lastRefresh.current = Date.now();

    start(() => router.refresh());
  }

  return (
    <button
      type="button"
      disabled={busy || offline}
      data-offline={offline}
      title={offline ? "Reconnect to refresh. Details may be out of date." : "Refresh this page"}
      aria-busy={busy}
      className="v49Refresh min-h-11 px-2 underline"
      onClick={refresh}
    >
      <span role="status">{offline ? "Offline · Updates paused" : busy ? "Updating…" : "Refresh"}</span>
    </button>
  );
}

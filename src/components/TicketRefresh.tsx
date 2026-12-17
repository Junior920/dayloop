"use client";

import { useRouter } from "next/navigation";

import { useEffect, useTransition } from "react";

export default function TicketRefresh() {
  const router = useRouter();

  const [busy, start] = useTransition();

  useEffect(() => {
    const check = () => {
      if (!document.hidden && !busy) {
        start(() => router.refresh());
      }
    };

    const timer = window.setInterval(check, 15000);

    document.addEventListener("visibilitychange", check);

    return () => {
      clearInterval(timer);

      document.removeEventListener("visibilitychange", check);
    };
  }, [router, busy]);

  return (
    <button
      type="button"
      disabled={busy}
      className="underline"
      onClick={() => start(() => router.refresh())}
    >
      {busy ? "Updating…" : "Refresh"}
    </button>
  );
}

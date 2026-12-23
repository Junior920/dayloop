"use client";

import AlertOptions from "./AlertOptions";
import PushDevice from "./PushDevice";
import NotificationTest from "./NotificationTest";
import { Bell } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type Page = {
  unread: number;
  items: {
    id: string;
    title: string;
    detail: string;
    unread: boolean;
    stamp: string;
  }[];
};

type Props = {
  initial: Page | null;
  load: (
    before: string | null,
    mark: string | null,
    scope?: string,
  ) => Promise<Page | null>;
};

export default function Inbox({ initial, load }: Props) {
  const [page, setPage] = useState(initial);

  const [before, setBefore] = useState<string | null>(null);

  const [failed, setFailed] = useState(!initial);
  const [busy, setBusy] = useState(false);

  const pending = useRef(false);

  // LOAD NOTIFICATIONS

  const refresh = useCallback(
    async (
      cursor: string | null,
      mark: string | null = null,
      scope?: string,
    ) => {
      if (pending.current) return;

      pending.current = true;
      setBusy(true);

      try {
        const result = await load(cursor, mark, scope);

        if (!result) throw new Error();

        setPage(result);
        setBefore(cursor);
        setFailed(false);
      } catch {
        setPage(null);
        setFailed(true);
      } finally {
        pending.current = false;
        setBusy(false);
      }
    },
    [load],
  );

  // AUTOMATIC REFRESH

  useEffect(() => {
    const check = () => {
      if (!document.hidden) void refresh(before);
    };

    const timer = window.setInterval(check, 30000);

    document.addEventListener("visibilitychange", check);

    return () => {
      window.clearInterval(timer);

      document.removeEventListener("visibilitychange", check);
    };
  }, [before, refresh]);

  // DELETE NOTIFICATIONS

  function clear(scope: "one" | "read" | "all", id: string) {
    const prompts = {
      one: "Delete this notification?",
      read: "Delete read notifications across all pages?",
      all: "Delete all notifications across all pages, including unread ones?",
    };

    if (window.confirm(prompts[scope] + " This cannot be undone.")) {
      void refresh(null, id, scope);
    }
  }

  return (
    <details className="my-4 rounded-2xl border border-current/20 p-4">
      {/* NOTIFICATION HEADER */}

      <summary className="cursor-pointer font-semibold">
        <Bell size={18} className="inline" /> Notifications{" "}
        <span aria-live="polite">
          {!!page?.unread && (
            <span className="rounded-full bg-[#B9165D] px-2 py-1 text-sm text-white">
              {page.unread} unread
            </span>
          )}
        </span>
      </summary>

      <PushDevice />

      <AlertOptions />

      <NotificationTest />

      {/* REFRESH */}

      <button
        type="button"
        className="my-3 underline"
        disabled={busy}
        onClick={() => refresh(null)}
      >
        {before ? "Back to latest" : "Refresh"}
      </button>

      {/* CLEAR NOTIFICATIONS */}

      {!before && page?.items[0] && (
        <div className="mb-3 flex flex-wrap gap-4">
          <button
            type="button"
            disabled={busy}
            className="underline"
            onClick={() => clear("read", page.items[0].id)}
          >
            Clear read
          </button>

          <button
            type="button"
            disabled={busy}
            className="underline"
            onClick={() => clear("all", page.items[0].id)}
          >
            Clear all
          </button>
        </div>
      )}

      {/* ERROR MESSAGE */}

      {failed && (
        <p role="alert">Could not load notifications. Try refreshing.</p>
      )}

      {/* EMPTY INBOX */}

      {page && !page.items.length && <p>No notifications yet.</p>}

      {/* NOTIFICATION LIST */}

      {page?.items.slice(0, 10).map((item) => (
        <div
          key={item.id}
          className="grid gap-2 border-t border-current/20 py-4 wrap-anywhere"
        >
          <small>{item.stamp} Ghana time</small>

          <strong>{item.title}</strong>

          <p>{item.detail}</p>

          {item.unread && (
            <button
              type="button"
              disabled={busy}
              className="justify-self-start underline"
              onClick={() => refresh(before, item.id)}
            >
              Mark as read
            </button>
          )}

          <button
            type="button"
            disabled={busy}
            className="justify-self-start underline"
            aria-label={"Delete notification: " + item.title}
            onClick={() => clear("one", item.id)}
          >
            Delete
          </button>
        </div>
      ))}

      {/* PAGINATION */}

      {page && page.items.length > 10 && (
        <button
          type="button"
          className="btn outline"
          disabled={busy}
          onClick={() => refresh(page.items[9].id)}
        >
          Older notifications
        </button>
      )}
    </details>
  );
}

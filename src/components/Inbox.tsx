"use client";

import { matchesText } from "./WorkspaceTools";
import AlertOptions from "./AlertOptions";
import PushDevice from "./PushDevice";
import NotificationTest from "./NotificationTest";
import { Bell, Check, Trash2, RefreshCw } from "lucide-react";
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

type Removal = { scope: "one" | "read" | "all"; id: string; title: string };

export function UnreadCount({ initial }: { initial: number }) {
  const [count, setCount] = useState(initial);
  useEffect(() => {
    const update = (event: Event) => setCount((event as CustomEvent<number>).detail);
    window.addEventListener("dayloop:unread", update);
    return () => window.removeEventListener("dayloop:unread", update);
  }, []);
  return count > 0 ? (
    <span className="dnBadge">
      <span aria-hidden="true">{count > 99 ? "99+" : count}</span>
      <span className="sr-only">{count} unread</span>
    </span>
  ) : null;
}

export default function Inbox({ initial, load }: Props) {
  const [page, setPage] = useState(initial);
  const [trail, setTrail] = useState<string[]>([]);
  const [failed, setFailed] = useState(!initial);
  const [busy, setBusy] = useState(false);
  const [removal, setRemoval] = useState<Removal | null>(null);
  const [message, setMessage] = useState<Page["items"][number] | null>(null);
  const reader = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (message && !reader.current?.open) reader.current?.showModal();
  }, [message]);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const pending = useRef(false);
  const [query, setQuery] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);

  const refresh = useCallback(async (
    path: string[], mark: string | null = null, scope?: string, move = false,
  ) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const result = await load(path[path.length - 1] ?? null, mark, scope);
      if (!result || !Array.isArray(result.items)) throw new Error();
      setPage(result);
      setTrail(path);
      if (move && scope) {
        setQuery("");
        setUnreadOnly(false);
      }
      setFailed(false);
      window.dispatchEvent(new CustomEvent("dayloop:unread", { detail: result.unread }));
      if (move) heading.current?.focus();
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }, [load]);

  useEffect(() => {
    const check = () => {
      if (!document.hidden && navigator.onLine && !dialog.current?.open && !reader.current?.open) void refresh(trail);
    };
    const timer = window.setInterval(check, 30000);
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [trail, refresh]);

  useEffect(() => {
    if (removal && !dialog.current?.open) dialog.current?.showModal();
  }, [removal]);

  function ask(scope: Removal["scope"], item: Page["items"][number]) {
    if (pending.current) return;
    setRemoval({ scope, id: item.id, title: item.title });
  }

  const filtered = unreadOnly || !!query.trim();
  const first = page?.items[0];
  const visible = (page?.items.slice(0, 10) ?? []).filter(item =>
    (!unreadOnly || item.unread) && matchesText([item.title, item.detail, item.stamp].join(" "), query)
  );
  return (
    <div className="dnInbox">
      <div className="dnRow">
        <h2 ref={heading} tabIndex={-1}>
          <span aria-live="polite">{page && (page.unread ? page.unread + " unread" : "All caught up")}</span>
        </h2>
        <button className="dnBtn" type="button" disabled={busy} onClick={() => refresh(trail)}>
          <RefreshCw size={16} aria-hidden="true" /> Refresh
        </button>
      </div>
      <details className="dnPrefs">
        <summary>Notification preferences</summary>
        <PushDevice />
        <AlertOptions />
        <NotificationTest />
      </details>
      {(first || filtered) && (
        <div className="w44Tools" role="search" aria-label="Notifications on this page">
          <input type="search" value={query} placeholder="Search messages on this page" aria-label="Search this page"
            onChange={event => setQuery(event.target.value)} />
          <button type="button" aria-pressed={unreadOnly} onClick={() => setUnreadOnly(!unreadOnly)}>Unread only</button>
          {filtered && <button type="button" onClick={() => { setQuery(""); setUnreadOnly(false); }}>Reset</button>}
        </div>
      )}
      {filtered && first && <p className="w44Hint" role="status">{visible.length
        ? visible.length + (visible.length === 1 ? " match on this page" : " matches on this page")
        : "No matches on this page. Reset filters or try another page."}</p>}
      {!!first && !trail.length && !filtered && (
        <details className="d90Manage">
          <summary>Manage messages</summary>
          <p>These actions affect your entire inbox, including other pages.</p>
          <div className="dnRow">
          <button type="button" className="dnBtn" disabled={busy || failed} onClick={() => ask("read", first)}>Delete read messages</button>
          <button type="button" className="dnBtn dnDanger" disabled={busy || failed} onClick={() => ask("all", first)}>Delete all</button>
          </div>
        </details>
      )}
      {failed && <p role="alert">Couldn’t update the inbox. {page && "These messages may be out of date. "}Refresh to try again.</p>}
      {page && !first && !failed && (
        <div className="dnEmpty">
          <Bell size={25} aria-hidden="true" />
          <strong>{trail.length ? "No older notifications" : "No notifications yet"}</strong>
          {!trail.length && <p>Updates about bookings and tickets will appear here.</p>}
        </div>
      )}
      <div className="dpMessages" aria-busy={busy}>
        {visible.map(item => (
          <article key={item.id} data-unread={item.unread}>
            <div className="dnRow">
              <small>{item.stamp} GMT</small>
              {item.unread && <span className="dnNew">Unread</span>}
            </div>
            <button type="button" className="d20read" disabled={busy} aria-haspopup="dialog"
              onClick={() => {
                setMessage(item);
                if (item.unread && !pending.current) void refresh(trail, item.id);
              }}>
              <strong>{item.title}</strong>
              <span>{item.detail?.replace(/\b(?:Ghana (?:local )?time|time in Ghana)\b/gi, "GMT")}</span>
              <b aria-hidden="true">Open message →</b>
            </button>
            <div className="dnRow">
              {item.unread && (
                <button type="button" className="dnBtn" disabled={busy || failed} onClick={() => refresh(trail, item.id)}>
                  <Check size={16} aria-hidden="true" /> Mark as read
                </button>
              )}
              <button type="button" className="dnBtn dnDanger" disabled={busy || failed}
                aria-label={"Delete notification: " + item.title} onClick={() => ask("one", item)}>
                <Trash2 size={16} aria-hidden="true" /> Delete
              </button>
            </div>
          </article>
        ))}
      </div>
      {page && (trail.length > 0 || page.items.length > 10) && (
        <nav aria-label="Notification pages" className="dnRow">
          {trail.length > 0 && <button type="button" className="dnBtn" disabled={busy} onClick={() => refresh(trail.slice(0,-1), null, undefined, true)}>← Newer</button>}
          {trail.length > 1 && <button type="button" className="dnBtn" disabled={busy} onClick={() => refresh([], null, undefined, true)}>Latest</button>}
          {page.items.length > 10 && <button type="button" className="dnBtn" disabled={busy} onClick={() => refresh([...trail, page.items[9].id], null, undefined, true)}>Older →</button>}
        </nav>
      )}
      <dialog ref={reader} aria-labelledby="dvSubject" className="dvReader"
        onClose={() => setMessage(null)}>
        <form method="dialog" className="w44ReaderTop">
          <small>{message?.stamp} GMT</small>
          <button type="submit" aria-label="Close message">×</button>
        </form>
        <h2 id="dvSubject">{message?.title}</h2>
        <p>{message?.detail?.replace(/\b(?:Ghana (?:local )?time|time in Ghana)\b/gi, "GMT")}</p>
        {failed && <p role="alert">Read status could not be synced. Refresh your inbox to retry.</p>}

      </dialog>
      <dialog ref={dialog} aria-labelledby="dnQuestion" aria-describedby="dnImpact" onClose={() => setRemoval(null)}>
        <h2 id="dnQuestion">{removal?.scope === "one" ? "Delete notification?" : removal?.scope === "read" ? "Delete all read messages?" : "Delete all messages?"}</h2>
        <p id="dnImpact">{removal?.scope === "one" ? "“" + removal.title + "” will be deleted." : removal?.scope === "read" ? "This deletes every read notification in your account, across all workspaces." : "This deletes all notifications across your account, including unread messages in other workspaces."} This cannot be undone.</p>
        <div className="dnRow">
          <button type="button" className="dnBtn" onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="button" className="dnBtn dnConfirm" disabled={!removal || busy} onClick={() => {
            if (!removal || pending.current) return;
            dialog.current?.close();
            void refresh([], removal.id, removal.scope, true);
          }}>Delete</button>
        </div>
      </dialog>
    </div>
  );
}

"use client";

import Decision95 from "./Decision95";

import "./owner-operations.css";
import { useEffect, useState, useTransition } from "react";

export default function QueueControl({
  branch,
  today,
  saveAction,
  restricted = false,
}: {
  restricted?: boolean;
  branch: {
    id: string;
    name: string;
    queue_open_date: string | null;
  };
  today: string;
  saveAction: (id: string, open: boolean) => Promise<boolean>;
}) {
  const [day, setDay] = useState(today);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);

  const open = branch.queue_open_date === day;
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const tick = () => setDay(new Date().toISOString().slice(0, 10));

    tick();

    const timer = setInterval(tick, 15000);

    return () => clearInterval(timer);
  }, []);

  function toggle() {
    setFailed(false);

    start(async () => {
      try {
        setFailed(!(await saveAction(branch.id, !open)));
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <div data-op11-branch={open ? "open" : "closed"}
      className="
        flex min-w-0 flex-1 flex-wrap
        items-center justify-between gap-3
      "
    >
      <div className="min-w-0 wrap-anywhere">
        <strong>{branch.name}</strong>

        <div role="status" data-open={open} className="mt-1 text-sm">
          {open ? "Open until midnight GMT" : "Queue closed"}
        </div>
      </div>

      <button
        type="button"
        className={open ? "btn outline" : "btn accent"}
        disabled={pending || (restricted && !open)}
        aria-haspopup={open ? "dialog" : undefined}
        onClick={() => open ? setClosing(true) : toggle()}
        aria-label={
          (open ? "Close queue for " : "Open queue for ") + branch.name
        }
      >
        {pending
          ? "Saving…"
          : open
            ? "Close queue"
            : restricted
              ? "Opening unavailable"
              : "Open queue"}
      </button>

      {closing && (
        <Decision95 title="Close this queue?" action="Close queue" destructive
          disabled={pending || !open}
          onDismiss={() => setClosing(false)}
          onConfirm={() => {
            if (!open || pending) return;
            setClosing(false);
            toggle();
          }}>
          <strong>{branch.name}</strong>
          <p>{open ? "Customers won’t be able to join this branch’s queue until it reopens." :
            "This queue is already closed."}</p>
        </Decision95>
      )}
      {failed && (
        <p role="alert">Couldn’t confirm the change. Refresh to check.</p>
      )}
    </div>
  );
}

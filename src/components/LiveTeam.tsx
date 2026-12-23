"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type Member = {
  worker: string;
  person: string;
  branch: string;
  setting: string;
  state: string;
};

export default function LiveTeam({
  sync,
}: {
  sync: (id?: string, mode?: string) => Promise<Member[] | null>;
}) {
  const [rows, setRows] = useState<Member[]>([]);

  const [note, setNote] = useState("Loading availability…");

  const [busy, setBusy] = useState(false);

  const pending = useRef(false);

  // LOAD AND UPDATE WORKER AVAILABILITY

  const refresh = useCallback(
    async (id?: string, mode?: string) => {
      if (pending.current) return;

      pending.current = true;
      setBusy(true);

      try {
        const result = await sync(id, mode);

        if (!result) {
          throw new Error();
        }

        setRows(result);

        setNote(result.length ? "" : "Add a worker to see availability.");
      } catch {
        setRows([]);

        setNote(
          id
            ? "Change unconfirmed. Refresh to check."
            : "Couldn’t load availability.",
        );
      } finally {
        pending.current = false;
        setBusy(false);
      }
    },
    [sync],
  );

  // AUTOMATIC REFRESH

  useEffect(() => {
    const check = () => {
      if (!document.hidden) {
        void refresh();
      }
    };

    const first = window.setTimeout(check, 0);

    const timer = window.setInterval(check, 30000);

    document.addEventListener("visibilitychange", check);

    window.addEventListener("dayloop-hours", check);

    return () => {
      clearTimeout(first);
      clearInterval(timer);

      document.removeEventListener("visibilitychange", check);

      window.removeEventListener("dayloop-hours", check);
    };
  }, [refresh]);

  return (
    <section
      className="
        mb-5 rounded-2xl
        border border-stone-400/30
        bg-[#F8FAFC] p-5
      "
    >
      {/* HEADER */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-2
        "
      >
        <strong className="text-xl">Today’s team</strong>

        <button
          type="button"
          disabled={busy}
          onClick={() => refresh()}
          className="
            text-sm font-bold
            text-[var(--accent)]
          "
        >
          Refresh
        </button>
      </div>

      <p className="my-3 text-sm">
        Ghana time · Updates every 30 seconds. Auto follows weekly hours.
        Changes save immediately and reset at midnight.
      </p>

      <div role="status">{note}</div>

      {/* WORKER AVAILABILITY */}

      {rows.map((row) => (
        <div
          key={row.worker}
          className="
            flex flex-wrap items-center
            gap-3 border-t
            border-stone-400/30 py-4
          "
        >
          <div
            className="
              min-w-0 flex-auto
              wrap-anywhere
            "
          >
            <strong>{row.person}</strong>

            <div className="text-sm">{row.branch}</div>
          </div>

          {/* CURRENT STATUS */}

          <span
            className="
              rounded-full
              bg-[var(--soft)]
              px-3 py-1
              text-sm font-bold
            "
          >
            {row.state}
          </span>

          {/* MANUAL CONTROLS */}

          {row.state !== "Paused" && (
            <select
              aria-label={"Mode for " + row.person + " at " + row.branch}
              className="
                max-w-full rounded-xl
                border border-stone-400
                p-2 text-sm
              "
              disabled={busy}
              value={row.setting}
              onChange={(event) => refresh(row.worker, event.target.value)}
            >
              {["Auto", "Serving", "On break", "Unavailable"].map((mode) => (
                <option key={mode}>{mode}</option>
              ))}
            </select>
          )}
        </div>
      ))}
    </section>
  );
}

"use client";

import "./visits-v95.css";
import { useState } from "react";

import { loadActivity, type Activity } from "./loadActivity";

type Props = {
  shop: string;

  branches: {
    id: string;
    name: string;
  }[];
};

// CONVERT DATABASE ACTIONS INTO READABLE MESSAGES

function describe(row: Activity) {
  const code = row.ticket
    ? "A" + String(row.ticket).padStart(3, "0")
    : "ticket";

  switch (row.kind) {
    case "call":
      return "Called " + code;

    case "missed":
      return "Marked " + code + " as missed";

    case "cancel":
      return "Cancelled " + code;

    case "transfer":
      return (
        "Transferred " +
        code +
        " · " +
        (row.previous ?? "Former worker") +
        " → " +
        (row.current_value ?? "Former worker")
      );

    case "mode":
      return "Availability · " + row.previous + " → " + row.current_value;

    default:
      return row.kind;
  }
}

// OWNER ACTIVITY DASHBOARD

export default function OwnerActivity({ shop, branches }: Props) {
  const [branch, setBranch] = useState("");

  const [rows, setRows] = useState<Activity[] | null>(null);

  const [more, setMore] = useState(false);

  const [busy, setBusy] = useState(false);

  const [failed, setFailed] = useState(false);

  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const visible = (rows ?? []).filter(row => {
    const text = [describe(row), row.staff, row.place, row.local_time].join(" ").toLowerCase();
    return (!kind || kind === row.kind) && words.every(word => text.includes(word));
  });
  const labels: Record<string, string> = {
    call: "Calls", missed: "Missed visits", cancel: "Cancellations",
    transfer: "Transfers", mode: "Availability",
  };

  // LOAD ACTIVITY RECORDS

  async function read(filter: string, append = false) {
    if (busy) return;

    setBusy(true);

    setFailed(false);

    const last = append ? rows?.at(-1) : undefined;

    try {
      const data = await loadActivity(shop, filter, last?.stamp, last?.id);

      if (!data) {
        setFailed(true);
        return;
      }

      const page = data.slice(0, 20);

      setRows(append ? [...(rows ?? []), ...page] : page);

      setMore(data.length > 20);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <details
      className="
        d95Activity my-5 rounded-2xl
        border border-current/20
        p-4
      "
      onToggle={(event) => {
        if (event.currentTarget.open) {
          void read(branch);
        }
      }}
    >
      <summary
        className="
          cursor-pointer
          font-bold
        "
      >
        Staff activity
      </summary>

      <p className="my-3 text-sm">GMT · Most recent first</p>

      {/* BRANCH FILTER */}

      <div
        className="
          flex flex-wrap
          items-center gap-3
        "
      >
        <select
          aria-label="Filter by branch"
          disabled={busy}
          value={branch}
          className="
            min-w-0 flex-1
            rounded-xl border p-3
          "
          onChange={(event) => {
            const value = event.target.value;

            setBranch(value);
            setQuery("");
            setKind("");

            setRows(null);

            setMore(false);

            void read(value);
          }}
        >
          <option value="">All branches</option>

          {branches.map((branchItem) => (
            <option key={branchItem.id} value={branchItem.id}>
              {branchItem.name}
            </option>
          ))}
        </select>

        {/* REFRESH BUTTON */}

        <button
          type="button"
          disabled={busy}
          className="btn outline"
          onClick={() => read(branch)}
        >
          Refresh
        </button>
      </div>

      {/* LOADING AND ERROR MESSAGES */}

      {busy && <p role="status">Loading activity…</p>}

      {failed && <p role="alert">Could not update history. Try refreshing.</p>}

      {!busy && !failed && rows?.length === 0 && (
        <p>No recorded staff activity yet.</p>
      )}

      {rows && rows.length > 0 && (
        <>
          <div className="d95Tools">
            <input type="search" aria-label="Search loaded activity" placeholder="Staff, branch or ticket"
              value={query} onChange={event => setQuery(event.target.value)} />
            <select aria-label="Activity type" value={kind} onChange={event => setKind(event.target.value)}>
              <option value="">All actions</option>
              {[...new Set([...rows.map(row => String(row.kind)), kind].filter(Boolean))].map(value =>
                <option key={value} value={value}>{labels[value] ?? value.replace(/_/g, " ")}</option>)}
            </select>
            {(query || kind) && <button type="button" onClick={() => { setQuery(""); setKind(""); }}>Reset</button>}
          </div>
          <p role="status">{visible.length} of {rows.length} loaded events{more ? " · Older events available" : ""}</p>
        </>
      )}
      {/* ACTIVITY HISTORY */}

      <ol className="w34Activity d95Log">
        {visible.map((row) => (
          <li
            key={row.id}
            className="
              grid gap-1
              border-b border-current/20
              py-4 wrap-anywhere
            "
          >
            <time className="text-sm" dateTime={row.stamp}>
              {row.local_time}
            </time>

            <b>{describe(row)}</b>

            <span>{row.place}</span>
            <span>{row.staff}</span>
          </li>
        ))}
      </ol>

      {/* LOAD OLDER ACTIVITY */}

      {more && (
        <button
          type="button"
          className="btn outline mt-3"
          disabled={busy}
          onClick={() => read(branch, true)}
        >
          Load older activity
        </button>
      )}
    </details>
  );
}

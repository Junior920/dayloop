"use client";

import "./owner-operations.css";
import "./operations-panel.css";
import { VisitPass } from "./VisitPass";
import { advanceTicket } from "@/app/queue/actions";

import { useCallback, useEffect, useRef, useState } from "react";

// TICKET INFORMATION

type Ticket = {
  id: string;
  branch_id: string;
  ticket_no: number;
  customer_name: string;
  customer_phone: string;
  worker_name: string;
  service_name: string;
  price_pesewas: number;
  minutes: number;
  status: string;
  created_at: string;
};

// GHANA TIME

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Accra",
  hour: "2-digit",
  minute: "2-digit",
});

// OWNER QUEUE DASHBOARD

export default function OwnerQueue({
  branches,
  loadAction,
}: {
  branches: {
    id: string;
    name: string;
  }[];

  loadAction: () => Promise<Ticket[] | null>;
}) {
  const [branch, setBranch] = useState("");
  const [query, setQuery] = useState("");
  const [workerName, setWorkerName] = useState("");
  const [stage, setStage] = useState("");
  const [queueChecked, setQueueChecked] = useState("");

  const [rows, setRows] = useState<Ticket[]>([]);

  const [note, setNote] = useState("Loading queue…");

  const [busy, setBusy] = useState(false);

  const [message, setMessage] = useState("");

  const pending = useRef(false);

  // LOAD CURRENT QUEUE

  const refresh = useCallback(async () => {
    if (pending.current) return;

    pending.current = true;

    setBusy(true);

    try {
      const result = await loadAction();

      if (!result) {
        setRows([]);
        setQueueChecked("");
        throw new Error();
      }

      setRows(result);
      setQueueChecked(clock.format(new Date()));

      setNote(navigator.onLine ? "" : "Offline. Reconnect to update the queue.");
    } catch {
      setNote("Couldn’t update the queue. Refresh before managing tickets.");
    } finally {
      pending.current = false;

      setBusy(false);
    }
  }, [loadAction]);

  // AUTOMATIC REFRESH

  useEffect(() => {
    const check = () => {
      if (!navigator.onLine) {
        setNote("Offline. Reconnect to update the queue.");
      } else if (!document.hidden) {
        void refresh();
      }
    };

    const first = window.setTimeout(check, 0);

    const timer = window.setInterval(check, 30000);

    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    window.addEventListener("offline", check);

    return () => {
      clearTimeout(first);

      clearInterval(timer);

      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
    };
  }, [refresh]);

  // CHANGE CUSTOMER STATUS

  async function change(ticket: Ticket, next: string) {
    if (pending.current || note || !navigator.onLine) return;

    const code = "A" + String(ticket.ticket_no).padStart(3, "0");

    const label = code + " · " + ticket.customer_name;

    // CONFIRM TICKET CANCELLATION

    if (next === "cancelled") {
      const warning =
        ticket.status === "serving" ? "Service is already in progress. " : "";

      const prompt = warning + "Cancel " + label + "? This cannot be undone.";

      if (!window.confirm(prompt)) {
        return;
      }
    }

    // CONFIRM MISSED CUSTOMER

    if (next === "missed" && !window.confirm("Mark missed? " + label)) {
      return;
    }

    // CONFIRM COMPLETED SERVICE

    if (next === "completed" && !window.confirm("Complete service? " + label)) {
      return;
    }

    pending.current = true;

    setBusy(true);

    setMessage("");

    const feedback: Record<string, string> = {
      ok: label + " · " + next,

      order:
        "Finish the current ticket or call the earlier ticket for this worker first.",

      unavailable: "Check worker availability, hours and service assignment.",

      conflict: "A confirmed appointment overlaps this service.",

      changed: "Ticket changed or expired. Check the updated queue.",

      failed: "Update unconfirmed. Check the queue before retrying.",
    };

    try {
      const result = await advanceTicket(ticket.id, next, ticket.status);

      setMessage(feedback[result] ?? feedback.failed);
    } catch {
      setMessage(feedback.failed);
    } finally {
      pending.current = false;

      await refresh();
    }
  }

  // FILTER BY BRANCH

  const branchRows = rows.filter(ticket => !branch || ticket.branch_id === branch);
  const normalize = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const words = normalize(query.trim()).split(/\s+/);
  const locations = new Map(branches.map(b => [b.id, b.name] as const));
  const names = Array.from(new Set(branchRows.map(ticket => ticket.worker_name).filter(Boolean))).sort();
  const matches = branchRows.filter(ticket => {
    if (workerName && ticket.worker_name !== workerName) return false;
    const text = normalize([
      "A" + String(ticket.ticket_no).padStart(3, "0"),
      ticket.customer_name, ticket.service_name, ticket.worker_name, locations.get(ticket.branch_id),
    ].join(" "));
    return words.every(word => text.includes(word));
  });
  const list = matches.filter(ticket => !stage || ticket.status === stage);

  // QUEUE STATISTICS

  const count = (state: string) =>
    matches.filter((ticket) => ticket.status === state).length;

  return (
    <section id="live-desk" tabIndex={-1} aria-label="Current tickets" data-op11-live="live"
      className="dlDesk
        rounded-2xl
        border border-stone-400/30
        bg-[#F8FAFC]
        p-5
      "
    >
      <h2 className="w39Title">Current tickets</h2>

      <div
        className="
          flex flex-wrap
          items-center justify-between
          gap-3
        "
      >
        <select
          aria-label="Filter by branch"
          value={branch}
          onChange={(event) => { setBranch(event.target.value); setWorkerName(""); }}
          className="
            max-w-full rounded-xl
            border border-stone-400/50
            bg-transparent p-3
          "
        >
          <option value="">All branches</option>

          {branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </select>

        <button
          disabled={busy}
          onClick={() => void refresh()}
          className="
            font-bold
            text-[var(--accent)]
          "
        >
          {busy ? "Updating…" : "Refresh"}
        </button>
      </div>

      <p className="doStamp">
        {queueChecked && !note ? "Updated " + queueChecked + " GMT · " : ""}
        Refreshes every 30 seconds while open
      </p>
      <div className="doSearch op75QueueSearch">
        {(names.length > 1 || workerName) && (
          <select value={workerName} aria-label="Filter by worker name"
            onChange={event => setWorkerName(event.target.value)}>
            <option value="">All worker names</option>
            {workerName && !names.includes(workerName) &&
              <option value={workerName}>{workerName} (no active tickets)</option>}
            {names.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
        )}
        <input type="search" aria-label="Find a ticket by number, customer, branch, service or worker"
          placeholder="Ticket, name or service"
          value={query} onChange={event => setQuery(event.target.value)} />
        <button type="button" disabled={!query && !stage && !branch && !workerName}
          onClick={() => { setQuery(""); setStage(""); setBranch(""); setWorkerName(""); }}>Reset</button>
      </div>
      {!note && <p className="doResult" role="status">
        {list.length} of {branchRows.length} {branchRows.length === 1 ? "ticket" : "tickets"} · {branch ? locations.get(branch) : "All branches"}
      </p>}

      {/* ACTION FEEDBACK */}

      {message && (
        <p
          role="status"
          className="
            mb-4 font-semibold
            wrap-anywhere
          "
        >
          {message}
        </p>
      )}

      {note && <p role="status" className="doWarning">
        {note} {queueChecked && "Last updated at " + queueChecked + " GMT. Information may be outdated."}
      </p>}
      {(!note || rows.length > 0) && (
        <>
          {/* QUEUE SUMMARY */}

          <div className="w34Stages w39Stages" role="group" aria-label="Filter matching tickets by status">
            <button type="button" aria-pressed={!stage} onClick={() => setStage("")}>
              <span>All</span><strong>{matches.length}</strong>
            </button>
            {(["waiting", "called", "serving"] as const).map(state => (
              <button type="button" key={state} aria-pressed={stage === state}
                onClick={() => setStage(stage === state ? "" : state)}>
                <span>{state === "serving" ? "Serving" : state === "called" ? "Called" : "Waiting"}</span>
                <strong>{count(state)}</strong>
              </button>
            ))}
          </div>

          {/* EMPTY QUEUE */}

          {!list.length && <p>{branchRows.length ? "No tickets match these filters. Select Reset to show all tickets." : "No active tickets here today."}</p>}

          {/* CUSTOMER TICKETS */}

          <div className="dlDeskGrid doGrid">
          {list.map((ticket) => (
            <article data-op11-stage={ticket.status}
              key={ticket.id} data-stage={ticket.status}
              className="
                grid gap-2
                border-t border-stone-400/30
                py-5 wrap-anywhere
              "
            >
              <div className="vpDeskTop">
                <span>{locations.get(ticket.branch_id)}</span>
                <span className="capitalize">{ticket.status}</span>
              </div>
              <VisitPass code={"A" + String(ticket.ticket_no).padStart(3, "0")} name={ticket.customer_name} />
              <div>
                {ticket.service_name}
                {" · "}
                {ticket.worker_name}
              </div>

              <div className="text-sm">
                GH₵
                {(ticket.price_pesewas / 100).toFixed(2)}
                {" · "}
                {ticket.minutes} min
                {" · Joined "}
                {clock.format(new Date(ticket.created_at))} GMT
              </div>

              <a
                className="w-fit underline"
                href={"tel:" + ticket.customer_phone}
              >
                {ticket.customer_phone}
              </a>

              {/* QUEUE MANAGEMENT BUTTONS */}

              <div
                className="
                  mt-2 flex flex-wrap gap-3
                "
              >
                {/* WAITING CUSTOMER */}

                {ticket.status === "waiting" && (
                  <button
                    disabled={busy || !!note}
                    className="btn accent"
                    onClick={() => change(ticket, "called")}
                  >
                    Call A{String(ticket.ticket_no).padStart(3, "0")}
                  </button>
                )}

                {/* CALLED CUSTOMER */}

                {ticket.status === "called" && (
                  <>
                    <button
                      disabled={busy || !!note}
                      className="btn accent"
                      onClick={() => change(ticket, "serving")}
                    >
                      Start service
                    </button>

                    <button
                      disabled={busy || !!note}
                      className="btn outline"
                      onClick={() => change(ticket, "missed")}
                    >
                      Mark missed
                    </button>
                  </>
                )}

                {/* CUSTOMER BEING SERVED */}

                {ticket.status === "serving" && (
                  <button
                    disabled={busy || !!note}
                    className="btn accent"
                    onClick={() => change(ticket, "completed")}
                  >
                    Complete service
                  </button>
                )}
              </div>
              {/* INDEPENDENT TICKET CANCELLATION */}

              <button
                type="button"
                disabled={busy || !!note}
                className="
                  justify-self-start
                  py-2 text-sm font-semibold
                  text-[var(--accent)]
                  underline underline-offset-4
                "
                onClick={() => change(ticket, "cancelled")}
              >
                Cancel A{String(ticket.ticket_no).padStart(3, "0")}
              </button>
            </article>
          ))}
          </div>
        </>
      )}
    </section>
  );
}

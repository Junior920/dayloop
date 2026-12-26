"use client";

import "./owner-operations.css";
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
  const term = query.trim().toLowerCase();
  const list = branchRows.filter(ticket =>
    (!stage || ticket.status === stage) &&
    (!term || [
      "A" + String(ticket.ticket_no).padStart(3, "0"),
      ticket.customer_name, ticket.service_name, ticket.worker_name,
    ].some(value => String(value ?? "").toLowerCase().includes(term)))
  );

  // QUEUE STATISTICS

  const count = (state: string) =>
    branchRows.filter((ticket) => ticket.status === state).length;

  return (
    <section data-op11-live="live"
      className="dlDesk
        rounded-2xl
        border border-stone-400/30
        bg-[#F8FAFC]
        p-5
      "
    >
      {/* BRANCH FILTER */}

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
          onChange={(event) => setBranch(event.target.value)}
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
        Checks every 30 seconds while visible
      </p>
      <div className="doSearch">
        <input type="search" aria-label="Find a ticket by number, customer, service or worker"
          placeholder="Ticket, customer, service or worker"
          value={query} onChange={event => setQuery(event.target.value)} />
        <select aria-label="Ticket status" value={stage} onChange={event => setStage(event.target.value)}>
          <option value="">All statuses</option>
          <option value="waiting">Waiting</option>
          <option value="called">Called</option>
          <option value="serving">Serving</option>
        </select>
        <button type="button" disabled={!query && !stage && !branch}
          onClick={() => { setQuery(""); setStage(""); setBranch(""); }}>Reset</button>
      </div>
      {!note && <p className="doResult" role="status">
        Showing {list.length} of {branchRows.length} tickets · {branch ? "Selected branch" : "All branches"}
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

          <dl className="dlDeskStats">
            {(["waiting", "called", "serving"] as const).map((state) => (
              <div key={state}>
                <dt>{state[0].toUpperCase() + state.slice(1)}</dt>
                <dd>{count(state)}</dd>
              </div>
            ))}
          </dl>

          {/* EMPTY QUEUE */}

          {!list.length && <p>{branchRows.length ? "No matching tickets. Try another search or reset the filters." : "No active tickets here today."}</p>}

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
              {/* TICKET NUMBER AND STATUS */}

              <div
                className="
                  flex flex-wrap
                  items-center gap-3
                "
              >
                <b
                  className="
                    rounded-xl
                    bg-[#B9165D]
                    px-3 py-2
                    text-xl text-white
                  "
                >
                  A{String(ticket.ticket_no).padStart(3, "0")}
                </b>

                <b>
                  {
                    branches.find((branch) => branch.id === ticket.branch_id)
                      ?.name
                  }
                </b>

                <span className="capitalize">{ticket.status}</span>
              </div>

              {/* CUSTOMER INFORMATION */}

              <b>{ticket.customer_name}</b>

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
                {clock.format(new Date(ticket.created_at))}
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
                    Call next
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
                Cancel ticket
              </button>
            </article>
          ))}
          </div>
        </>
      )}
    </section>
  );
}

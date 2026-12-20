"use client";

import { useState } from "react";

type Report = {
  period: string;
  queue: number;
  bookings: number;
  cancelled: number;
  missed: number;
  value: number;

  team: {
    branch_id: string;
    branch: string;
    worker_id: string | null;
    name: string;
    queue: number;
    bookings: number;
    value: number;
  }[];

  services?: {
    branch_id: string;
    branch: string;
    service_id: string | null;
    name: string;
    visits: number;
    queue: number;
    bookings: number;
    value: number;
  }[];
};

type Props = {
  branches: {
    id: string;
    name: string;
  }[];

  initial: Report | null;

  loadAction: (branch: string, days: number) => Promise<Report | null>;
};

export default function OwnerSummary({ branches, initial, loadAction }: Props) {
  const [report, setReport] = useState(initial);

  const [branchId, setBranchId] = useState("");

  const branchName =
    branches.find((b) => b.id === branchId)?.name ?? "All branches";

  const [busy, setBusy] = useState(false);

  // GENERATE SELECTED REPORT

  async function update(form: FormData) {
    setBusy(true);

    setBranchId(String(form.get("branch") ?? ""));

    try {
      setReport(
        await loadAction(String(form.get("branch")), Number(form.get("days"))),
      );
    } catch {
      setReport(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="
        my-5 rounded-2xl
        border border-stone-400/30
        p-5
      "
    >
      <h2 className="text-xl font-bold">Visit summary</h2>

      {/* REPORT FILTERS */}

      <form
        onSubmit={(event) => {
          event.preventDefault();

          void update(new FormData(event.currentTarget));
        }}
      >
        <fieldset disabled={busy} className="my-4 flex flex-wrap gap-3">
          {/* BRANCH SELECTION */}

          <select
            aria-label="Branch"
            name="branch"
            className="
              min-w-0 rounded-xl
              border p-3
            "
          >
            <option value="">All branches</option>

            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          {/* REPORTING PERIOD */}

          <select
            aria-label="Period"
            name="days"
            defaultValue="7"
            className="rounded-xl border p-3"
          >
            <option value="1">Today</option>

            <option value="7">Last 7 days</option>

            <option value="30">Last 30 days</option>
          </select>

          <button className="btn accent">
            {busy ? "Loading…" : "Show report"}
          </button>
        </fieldset>
      </form>

      {/* ERROR MESSAGE */}

      {!report && (
        <p role="alert">Couldn’t load this report. Try Show report again.</p>
      )}

      {/* BUSINESS STATISTICS */}

      {!busy && report && (
        <div aria-live="polite">
          <p className="text-sm">
            {branchName} · {report.period} · Ghana time
          </p>

          <dl
            className="
              my-4 divide-y
              divide-stone-400/30
            "
          >
            {Object.entries({
              "Completed visits": report.queue + report.bookings,

              "Queue tickets completed": report.queue,

              "Appointments completed": report.bookings,

              Cancelled: report.cancelled,

              Missed: report.missed,

              "Completed service value":
                "GH₵" + (report.value / 100).toFixed(2),
            }).map(([label, value]) => (
              <div
                key={label}
                className="
                  flex flex-wrap
                  justify-between
                  gap-2 py-3
                "
              >
                <dt>{label}</dt>

                <dd className="font-bold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          {/* BRANCH PERFORMANCE COMPARISON */}

          {!branchId && branches.length > 1 && (
            <BranchComparison branches={branches} report={report} />
          )}

          {/* POPULAR SERVICES */}

          <h3 className="mt-6 text-lg font-bold">Popular services</h3>

          {!Array.isArray(report.services) ? (
            <p role="status" className="my-3">
              Service breakdown unavailable. Select Show report to retry.
            </p>
          ) : report.services.length === 0 ? (
            <p className="my-3">No completed services in this period.</p>
          ) : (
            <ol className="divide-y divide-stone-400/30">
              {report.services.map((s) => (
                <li
                  key={s.branch_id + "-" + (s.service_id ?? "unknown")}
                  className="
          flex flex-wrap
          justify-between
          gap-3 py-4
        "
                >
                  {/* SERVICE DETAILS */}

                  <div className="min-w-0 wrap-anywhere">
                    <strong>{s.name}</strong>

                    <div className="text-sm">{s.branch}</div>

                    <div className="text-sm">
                      Queue {s.queue}
                      {" · "}
                      Appointments {s.bookings}
                    </div>
                  </div>

                  {/* SERVICE STATISTICS */}

                  <div className="ml-auto text-right tabular-nums">
                    <strong>{s.visits} completed</strong>

                    <div className="text-sm">
                      GH₵{(s.value / 100).toFixed(2)}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}

          {/* INDIVIDUAL WORKER PERFORMANCE */}

          <h3 className="mt-6 text-lg font-bold">Completed visits by worker</h3>

          {report.team.length === 0 && (
            <p className="my-3">No completed visits in this period.</p>
          )}

          <ul className="mb-4 divide-y divide-stone-400/30">
            {report.team.map((w) => (
              <li
                key={w.branch_id + "-" + (w.worker_id ?? "unknown")}
                className="
        flex flex-wrap
        justify-between
        gap-3 py-4
      "
              >
                {/* WORKER DETAILS */}

                <div className="min-w-0 wrap-anywhere">
                  <span className="font-semibold">{w.name}</span>

                  <div className="text-sm">{w.branch}</div>

                  <div className="text-sm">
                    Queue {w.queue}
                    {" · "}
                    Appointments {w.bookings}
                  </div>
                </div>

                {/* WORKER STATISTICS */}

                <div
                  className="
          ml-auto text-right
          tabular-nums
        "
                >
                  <div className="font-semibold">
                    GH₵{(w.value / 100).toFixed(2)}
                  </div>

                  <div className="text-sm">
                    {w.queue + w.bookings} completed
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <p className="text-sm">
            Based on ticket and appointment dates. Service value does not
            confirm payment.
          </p>
        </div>
      )}
    </section>
  );
}

// BRANCH PERFORMANCE COMPARISON

function BranchComparison({
  branches,
  report,
}: {
  branches: Props["branches"];
  report: Report;
}) {
  const totals = new Map(
    branches.map((b) => [
      b.id,
      {
        ...b,
        visits: 0,
        value: 0,
      },
    ]),
  );

  // CALCULATE EACH BRANCH'S TOTALS

  for (const w of report.team) {
    const row = totals.get(w.branch_id);

    if (!row) continue;

    row.visits += w.queue + w.bookings;

    row.value += w.value;
  }

  // SORT BY COMPLETED VISITS

  const rows = [...totals.values()].sort(
    (a, b) => b.visits - a.visits || a.name.localeCompare(b.name),
  );

  const count = report.queue + report.bookings;

  return (
    <section
      className="
        my-6 border-y
        border-stone-400/30
        py-5
      "
    >
      <h3 className="text-lg font-bold">Branch comparison</h3>

      <p className="text-sm">Share of completed visits</p>

      <ul className="mt-4 grid gap-5">
        {rows.map((row) => {
          const share = count ? (100 * row.visits) / count : 0;

          return (
            <li key={row.id}>
              {/* BRANCH NAME AND VALUE */}

              <div
                className="
                  flex flex-wrap
                  justify-between
                  gap-2 font-semibold
                "
              >
                <span className="wrap-anywhere">{row.name}</span>

                <span className="tabular-nums">
                  GH₵{(row.value / 100).toFixed(2)}
                </span>
              </div>

              {/* PERFORMANCE BAR */}

              <div
                aria-hidden="true"
                className="
                  my-2 h-2
                  overflow-hidden
                  rounded-full
                  bg-stone-400/20
                "
              >
                <div
                  className="
                    h-full rounded-full
                    bg-[var(--accent)]
                  "
                  style={{
                    width: share + "%",
                  }}
                />
              </div>

              {/* COMPLETED VISITS */}

              <div
                className="
                  flex justify-between
                  text-sm tabular-nums
                "
              >
                <span>{row.visits} completed</span>

                <span>{count ? share.toFixed(1) + "%" : "—"}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

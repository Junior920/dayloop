"use client";

import "./owner-operations.css";
import "./operations-panel.css";
import { useState } from "react";

type Report = {
  previous?: {
    period: string;
    completed: number;
    cancelled: number;
    missed: number;
    value: number;
  };

  waits?: {
    queue: number;
    bookings: number;
    queue_minutes: number | null;
    booking_minutes: number | null;
  };

  hours?: {
    hour: number;
    visits: number;
  }[];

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

function downloadSummary(report: Report, branch: string) {
  const lines = [
    ["Branch", branch],
    ["Period (GMT)", report.period],
    ["Completed visits", report.queue + report.bookings],
    ["Completed queue visits", report.queue],
    ["Completed appointments", report.bookings],
    ["Cancelled", report.cancelled],
    ["Missed", report.missed],
    ["Completed service value (GHS)", (report.value / 100).toFixed(2)],
    [],
    ["Service", "Branch", "Queue", "Appointments", "Completed", "Service value (GHS)"],
    ...(report.services ?? []).map(row => [
      row.name, row.branch, row.queue, row.bookings, row.visits, (row.value / 100).toFixed(2),
    ]),
  ];
  function cell(value: string | number) {
    const raw = String(value ?? "").replace(/[\r\n\t]/g, " ");
    const safe = typeof value === "string" && /^\s*[=+@-]/.test(raw) ? "'" + raw : raw;
    return '"' + safe.replace(/"/g, '""') + '"';
  }
  const csv = lines.map(row => row.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "Dayloop-visits-" + new Date().toISOString().slice(0, 10) + ".csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export default function OwnerSummary({ branches, initial, loadAction }: Props) {
  const [report, setReport] = useState(initial);
  const [failed, setFailed] = useState(false);

  const [branchId, setBranchId] = useState("");

  const branchName =
    branches.find((b) => b.id === branchId)?.name ?? "All branches";

  const [busy, setBusy] = useState(false);

  // GENERATE SELECTED REPORT

  async function update(form: FormData) {
    if (busy) return;
    const selected = String(form.get("branch") ?? "");
    setBusy(true);
    setFailed(false);
    try {
      const next = await loadAction(selected, Number(form.get("days")));
      if (!next) throw new Error();
      setBranchId(selected);
      setReport(next);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const total = report ? report.queue + report.bookings : 0;
  const queueShare = report && total ? Math.round(report.queue / total * 100) : 0;

  return (
    <section data-dl-report="visits"
      className="
        dlVisitReport my-5 rounded-2xl
        border border-stone-400/30
        p-5
      "
    >
      <h2 className="text-xl font-bold">Visit performance</h2>
      <p className="w29Hint">Compare visits across branches or review one location.</p>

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

      {failed && report && (
        <p role="alert">Couldn’t refresh. The previous report is still shown below.</p>
      )}
      {busy && <p role="status">Updating report…</p>}
      {report && (
        <div aria-live="polite">
          <div className="op75Report">
            <div><strong>{branchName}</strong><span>{report.period} · GMT</span></div>
            <button type="button" className="op75Button" disabled={busy}
              onClick={() => downloadSummary(report, branchName)}>
              {failed ? "Download previous report" : "Download CSV"}
            </button>
          </div>
          {total > 0 && (
            <div className="op75Average">
              <span>Average service value per completed visit</span>
              <strong>GH₵{(report.value / (100 * total)).toFixed(2)}</strong>
            </div>
          )}

          <section className="w29Mix" aria-label="Completed visits">
            <div>
              <span>Completed visits</span>
              <strong>{total.toLocaleString("en-GB")}</strong>
            </div>
            {total > 0 ? (
              <div>
                <div className="w29Legend">
                  <span>Queue · {queueShare}%</span>
                  <span>Appointments · {100 - queueShare}%</span>
                </div>
                <div className="w29Bar" aria-hidden="true">
                  <div style={{ width: queueShare + "%" }} />
                </div>
              </div>
            ) : <p>No completed visits yet. Choose a longer period to see peak hours and service breakdowns.</p>}
          </section>
          <dl data-dl-metrics="visits"
            className="
              my-4 divide-y
              divide-stone-400/30
            "
          >
            {Object.entries({
              "Completed queue visits": report.queue,

              "Completed appointments": report.bookings,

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

          {/* PEAK BUSINESS HOURS */}

          {/* BUSINESS PERFORMANCE TRENDS */}

          <Trends report={report} />

          {total > 0 && <PeakHours report={report} />}

          {/* AVERAGE CUSTOMER WAITING TIME */}

          {(total > 0 || !!report.waits?.queue || !!report.waits?.bookings) && <WaitTimes report={report} />}

          {total > 0 && <div className="w39Breakdown">
          <section>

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

          </section>
          <section>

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

          </section>
          </div>}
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

// PEAK BUSINESS HOURS

function PeakHours({ report }: { report: Report }) {
  const rows = report.hours;

  if (!Array.isArray(rows)) {
    return <p>Peak hours unavailable. Select Show report to retry.</p>;
  }

  const total = report.queue + report.bookings;

  const timed = rows.reduce((sum, row) => sum + row.visits, 0);

  const peak = rows[0]?.visits ?? 0;

  const time = (h: number) => String(h % 24).padStart(2, "0") + ":00";

  return (
    <section className="my-6">
      {/* CHART HEADING */}

      <h3 className="text-lg font-bold">Peak business hours</h3>

      <p className="text-sm">
        Service start times in GMT
        {" · "}
        {timed} of {total} completed visits
      </p>

      {/* EMPTY REPORT */}

      {total === 0 ? (
        <p>No completed visits in this period.</p>
      ) : timed === 0 ? (
        <p>No start times recorded for these visits.</p>
      ) : (
        <ol className="mt-4 grid gap-3">
          {rows.map(({ hour, visits }) => (
            <li key={hour}>
              {/* TIME AND VISIT COUNT */}

              <div
                className="
                  flex flex-wrap
                  justify-between
                  gap-2 tabular-nums
                "
              >
                <span>
                  {time(hour)} – {time(hour + 1)}
                  {visits === peak && <strong> · Peak</strong>}
                </span>

                <span>
                  {visits} {visits === 1 ? "visit" : "visits"}
                </span>
              </div>

              {/* HORIZONTAL BAR */}

              <div
                aria-hidden="true"
                className="
                  mt-1 h-2 rounded-full
                  bg-stone-400/20
                "
              >
                <div
                  className="
                    h-full rounded-full
                    bg-[var(--accent)]
                  "
                  style={{
                    width: (100 * visits) / peak + "%",
                  }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}

      {/* INCOMPLETE HISTORICAL RECORDS */}

      {timed > 0 && timed < total && (
        <p className="mt-3 text-sm">
          Missing start times for {total - timed} of {total} visits.
        </p>
      )}
    </section>
  );
}

// AVERAGE CUSTOMER WAITING TIME

function WaitTimes({ report }: { report: Report }) {
  const w = report.waits;

  if (!w) {
    return <p>Waiting times unavailable. Select Show report to retry.</p>;
  }

  const rows = [
    {
      label: "Queue",
      from: "Ticket issued",
      minutes: w.queue_minutes,
      count: w.queue,
      total: report.queue,
    },
    {
      label: "Appointments",
      from: "Check-in",
      minutes: w.booking_minutes,
      count: w.bookings,
      total: report.bookings,
    },
  ];

  return (
    <section
      className="
        my-6 border-y
        border-stone-400/30
        py-5
      "
    >
      {/* REPORT HEADING */}

      <h3 className="text-lg font-bold">Average waiting time</h3>

      <dl className="divide-y divide-stone-400/30">
        {rows.map((r) => (
          <div
            key={r.label}
            className="
              flex flex-wrap
              justify-between
              gap-2 py-3
            "
          >
            {/* CUSTOMER TYPE */}

            <dt>
              <strong>{r.label}</strong>

              <div className="text-sm">{r.from} to service start</div>
            </dt>

            {/* AVERAGE WAIT */}

            <dd
              className="
                ml-auto text-right
                tabular-nums
              "
            >
              <strong>
                {r.minutes == null ? "No data" : r.minutes.toFixed(1) + " min"}
              </strong>

              <div className="text-sm">
                {r.count} of {r.total} completed
              </div>
            </dd>
          </div>
        ))}
      </dl>

      {/* CALCULATION INFORMATION */}

      <p className="text-sm">
        Queue times include remote waiting. Appointment times include early
        arrival.
      </p>
    </section>
  );
}

// BUSINESS PERFORMANCE TRENDS

function Trends({ report }: { report: Report }) {
  const prev = report.previous;

  if (!prev) {
    return <p>Trends unavailable. Select Show report to retry.</p>;
  }

  const rows = [
    ["Completed visits", report.queue + report.bookings, prev.completed],
    ["Service value", report.value, prev.value],
    ["Cancelled", report.cancelled, prev.cancelled],
    ["Missed", report.missed, prev.missed],
  ] as const;

  return (
    <section className="my-6">
      {/* REPORT HEADING */}

      <h3 className="text-lg font-bold">Business trends</h3>

      <p className="text-sm">Compared with {prev.period}</p>

      <p className="text-sm">The current period includes today so far.</p>

      {/* PERFORMANCE COMPARISON */}

      <dl className="mt-3 divide-y divide-stone-400/30">
        {rows.map(([label, current, prior]) => {
          const format = (n: number) =>
            label === "Service value"
              ? "GH₵" + (n / 100).toFixed(2)
              : String(n);

          const diff = current - prior;

          const change =
            diff === 0
              ? "No change"
              : prior === 0
                ? "Up from zero"
                : (diff > 0 ? "+" : "") +
                  ((100 * diff) / prior).toFixed(1) +
                  "%";

          return (
            <div
              key={label}
              className="
                flex flex-wrap
                justify-between
                gap-2 py-3
              "
            >
              {/* PREVIOUS PERFORMANCE */}

              <dt>
                <strong>{label}</strong>

                <div className="text-sm">Previous {format(prior)}</div>
              </dt>

              {/* CURRENT PERFORMANCE */}

              <dd
                className="
                  ml-auto text-right
                  tabular-nums
                "
              >
                <strong>{format(current)}</strong>

                <div className="text-sm">{change}</div>
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

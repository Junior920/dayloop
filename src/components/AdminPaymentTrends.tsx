"use client";

import { useState } from "react";

type Trend = {
  grain: string;
  starts_on: string;
  payments: number;
  pesewas: number;
};

type Period = "day" | "week" | "month";

const periods = [
  { key: "day", label: "Daily" },
  { key: "week", label: "Weekly" },
  { key: "month", label: "Monthly" },
] as const;

function money(amount: number) {
  return (
    "GH₵" +
    (amount / 100).toLocaleString("en-GH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

function formatDate(value: string, period: Period) {
  const date = new Date(value + "T00:00:00Z");

  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Accra",
    month: "short",
    ...(period === "month"
      ? { year: "2-digit" as const }
      : { day: "numeric" as const }),
  }).format(date);
}

export default function AdminPaymentTrends({ trends }: { trends: Trend[] }) {
  const [period, setPeriod] = useState<Period>("day");

  const [metric, setMetric] = useState<"amount" | "count">("amount");

  const [selected, setSelected] = useState<number | null>(null);

  const rows = trends.filter((item) => item.grain === period);

  const total = rows.reduce((sum, item) => sum + item.pesewas, 0);

  const count = rows.reduce((sum, item) => sum + item.payments, 0);

  function value(item: Trend) {
    return metric === "amount" ? item.pesewas : item.payments;
  }

  const maximum = Math.max(1, ...rows.map(value));

  const active = selected === null ? null : rows[selected];

  const description =
    period === "day"
      ? "Last 7 days"
      : period === "week"
        ? "Last 8 weeks · Monday start"
        : "Last 12 months";

  return (
    <section
      className="
        mt-8 rounded-3xl
        border border-stone-400/30
        p-5 sm:p-7
      "
    >
      {/* SECTION HEADING */}

      <p
        className="
          text-xs font-bold uppercase
          tracking-widest text-[#b54719]
        "
      >
        Dayloop analytics
      </p>

      <h2
        className="mt-2"
        style={{
          fontSize: "26px",
          fontWeight: 700,
          lineHeight: 1.3,
        }}
      >
        Payment trends
      </h2>

      <p className="mt-2 text-sm opacity-75">{description} · Ghana time</p>

      {/* PERIOD SELECTOR */}

      <div
        className="
          mt-6 flex flex-wrap
          items-center justify-between gap-4
        "
      >
        <div
          className="
            inline-flex flex-wrap gap-1
            rounded-2xl border
            border-stone-400/30 p-1
          "
        >
          {periods.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={period === item.key}
              onClick={() => {
                setPeriod(item.key);
                setSelected(null);
              }}
              className={`
                rounded-xl px-3 py-2
                text-sm font-semibold
                transition-colors
                ${period === item.key ? "bg-[#ac4117] text-white" : ""}
              `}
            >
              {item.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Chart metric"
          value={metric}
          onChange={(event) => {
            setMetric(event.target.value === "count" ? "count" : "amount");
            setSelected(null);
          }}
          className="
            rounded-xl border
            border-stone-400/40
            bg-transparent px-3 py-2
            text-sm
          "
        >
          <option value="amount">Payment amount</option>

          <option value="count">Transactions</option>
        </select>
      </div>

      {/* SUMMARY FIGURES */}

      <div className="mt-7 grid gap-5 sm:grid-cols-2">
        <div>
          <p className="text-sm opacity-75">Test payment value</p>

          <p
            className="mt-2 tabular-nums"
            style={{
              fontSize: "28px",
              fontWeight: 700,
              lineHeight: 1.2,
            }}
          >
            {money(total)}
          </p>
        </div>

        <div>
          <p className="text-sm opacity-75">Recorded transactions</p>

          <p
            className="mt-2 tabular-nums"
            style={{
              fontSize: "28px",
              fontWeight: 700,
              lineHeight: 1.2,
            }}
          >
            {count}
          </p>
        </div>
      </div>

      {/* INTERACTIVE CHART */}

      <div className="mt-8 overflow-x-auto">
        <div
          style={{
            minWidth: `${rows.length * 56}px`,
          }}
        >
          <div
            className="
              relative flex h-56
              items-end gap-2
              border-b border-stone-400/40
            "
          >
            {/* GRID LINES */}

            <div
              aria-hidden="true"
              className="
                pointer-events-none absolute
                inset-0 flex flex-col
                justify-between
              "
            >
              {[0, 1, 2, 3, 4].map((line) => (
                <div
                  key={line}
                  className="
                    border-t border-dashed
                    border-stone-400/20
                  "
                />
              ))}
            </div>

            {/* PAYMENT BARS */}

            {rows.map((item, index) => {
              const amount = value(item);

              const height = (amount / maximum) * 100;

              const label = formatDate(item.starts_on, period);

              return (
                <button
                  key={item.starts_on}
                  type="button"
                  aria-label={`${label}, ${money(
                    item.pesewas,
                  )}, ${item.payments} payments`}
                  aria-pressed={selected === index}
                  onClick={() => setSelected(index)}
                  onFocus={() => setSelected(index)}
                  onMouseEnter={() => setSelected(index)}
                  className="
                    relative flex h-full
                    min-w-0 flex-1
                    cursor-pointer items-end
                    justify-center
                  "
                >
                  <span
                    className={`
                      block w-full max-w-12
                      rounded-t-lg
                      transition-all duration-500
                      motion-reduce:transition-none
                      ${selected === index ? "bg-[#84300f]" : "bg-[#bd4b19]"}
                    `}
                    style={{
                      height: `${height}%`,
                      minHeight: amount > 0 ? 4 : 0,
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* DATE LABELS */}

          <div className="mt-3 flex gap-2">
            {rows.map((item) => (
              <div
                key={item.starts_on}
                className="
                  min-w-0 flex-1
                  text-center text-xs
                  opacity-75
                "
              >
                {formatDate(item.starts_on, period)}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SELECTED PERIOD DETAILS */}

      <div
        aria-live="polite"
        className="
          mt-6 rounded-2xl
          border border-stone-400/30
          p-4
        "
      >
        {active ? (
          <>
            <strong>
              {period === "week" && "Week of "}
              {formatDate(active.starts_on, period)}
            </strong>

            <div
              className="
                mt-2 flex flex-wrap
                justify-between gap-3
              "
            >
              <span>
                {active.payments}{" "}
                {active.payments === 1 ? "transaction" : "transactions"}
              </span>

              <strong>{money(active.pesewas)}</strong>
            </div>
          </>
        ) : (
          <p className="text-sm opacity-75">
            Select a bar to view payment details.
          </p>
        )}
      </div>

      <p className="mt-5 text-sm opacity-75">
        Test mode · No actual revenue collected
      </p>
    </section>
  );
}

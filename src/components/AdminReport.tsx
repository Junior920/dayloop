"use client";

import { useState } from "react";
import "./admin-reports.css";

type Payment = {
  grain: string;
  starts_on: string;
  payments: number;
  pesewas: number;
};

type Growth = {
  label: string;
  registrations: number;
  trials: number;
};

export default function AdminReport({
  payments,
  growth,
}: {
  payments?: Payment[];
  growth?: Growth[];
}) {
  const [period, setPeriod] = useState("day");
  const [count, setCount] = useState(false);
  const [months, setMonths] = useState(6);

  const currency = new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
  });

  const date = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Accra",
    month: "short",
    ...(period === "month"
      ? { year: "numeric" }
      : { day: "numeric", year: "2-digit" }),
  });

  const rows = growth
    ? growth.slice(-months).map((g) => ({
        label: g.label,
        a: Number(g.registrations),
        b: Number(g.trials),
      }))
    : (payments ?? [])
        .filter((p) => p.grain === period)
        .sort((a, b) => a.starts_on.localeCompare(b.starts_on))
        .map((p) => ({
          label: date.format(new Date(p.starts_on)),
          a: Number(count ? p.payments : p.pesewas),
          b: 0,
        }));

  const max = Math.max(1, ...rows.flatMap((r) => [r.a, r.b]));

  const totalA = rows.reduce((sum, r) => sum + r.a, 0);
  const totalB = rows.reduce((sum, r) => sum + r.b, 0);

  const fmt = (n: number) =>
    growth || count
      ? n.toLocaleString("en-GH")
      : currency.format(n / 100);

  return (
    <section className="dlReport">
      <h3>
        {growth
          ? "Registrations and trials"
          : "Test payment trends"}
      </h3>

      <p>
        {growth
          ? `Last ${months} months`
          : period === "week"
            ? "Last 8 weeks"
            : period === "month"
              ? "Last 12 months"
              : "Last 7 days"}
        {" · Ghana time"}
      </p>

      {growth ? (
        <div className="dlRange" role="group"
          aria-label="Growth reporting period">
          {[3, 6].map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={months === m}
              onClick={() => setMonths(m)}
            >
              {m} months
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="dlRange" role="group"
            aria-label="Reporting period">
            {["day", "week", "month"].map((v, i) => (
              <button
                key={v}
                type="button"
                aria-pressed={period === v}
                onClick={() => setPeriod(v)}
              >
                {["7 days", "8 weeks", "12 months"][i]}
              </button>
            ))}
          </div>

          <div className="dlRange" role="group"
            aria-label="Payment metric">
            <button
              type="button"
              aria-pressed={!count}
              onClick={() => setCount(false)}
            >
              Amount
            </button>
            <button
              type="button"
              aria-pressed={count}
              onClick={() => setCount(true)}
            >
              Payments
            </button>
          </div>
        </>
      )}

      <div className="dlReportTotals" aria-live="polite">
        <div>
          <span>
            {growth
              ? "Business registrations"
              : count
                ? "Recorded test payments"
                : "Total test payment value"}
          </span>
          <strong>{fmt(totalA)}</strong>
        </div>

        {growth && (
          <div>
            <span>Trials started</span>
            <strong>{fmt(totalB)}</strong>
          </div>
        )}
      </div>

      {growth && (
        <div className="dlKey">
          <span>Registrations</span>
          <span>Trials started</span>
        </div>
      )}

      {!rows.length ? (
        <div className="dlReportEmpty" role="status">
          No reporting data available for this period.
        </div>
      ) : (
        <div aria-label="Reporting chart">
          {rows.map((r) => (
            <div className="dlRow" key={r.label}>
              <strong>{r.label}</strong>

              <div>
                {(growth ? [r.a, r.b] : [r.a]).map((n, i) => (
                  <div className="dlLine" key={i}>
                    <div aria-hidden="true">
                      <i style={{ width: (n / max) * 100 + "%" }} />
                    </div>

                    <span>
                      <span className="sr-only">
                        {growth
                          ? i
                            ? "Trials "
                            : "Registrations "
                          : ""}
                      </span>
                      {fmt(n)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {!growth && (
        <p className="dlReportNote">
          Test mode. These transactions are excluded from
          actual subscription revenue.
        </p>
      )}
    </section>
  );
}

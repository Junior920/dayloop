"use client";

import { useState } from "react";

type Plan = {
  plan_code: string;
  plan_name: string;
  payment_count: number;
  total_pesewas: number;
  monthly_pesewas: number;
  annual_pesewas: number;
};

function money(amount: number) {
  return (
    "GH₵" +
    (amount / 100).toLocaleString("en-GH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export default function AdminPlanChart({ plans }: { plans: Plan[] }) {
  const [mode, setMode] = useState<"amount" | "count">("amount");

  const totalAmount = plans.reduce((sum, plan) => sum + plan.total_pesewas, 0);

  const totalCount = plans.reduce((sum, plan) => sum + plan.payment_count, 0);

  const monthly = plans.reduce((sum, plan) => sum + plan.monthly_pesewas, 0);

  const annual = plans.reduce((sum, plan) => sum + plan.annual_pesewas, 0);

  const total = mode === "amount" ? totalAmount : totalCount;

  const colours: Record<string, string> = {
    professional: "#B9165D",
    standard: "#28766a",
    starter: "#c18b35",
    enterprise: "#6657a7",
  };

  return (
    <section
      className="
        mt-8 rounded-3xl
        border border-stone-400/30
        p-5 sm:p-7
      "
    >
      {/* HEADING */}

      <p
        className="
          text-xs font-bold uppercase
          tracking-widest text-[#B9165D]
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
        Payment breakdown
      </h2>

      <p className="mt-2 text-sm opacity-75">
        Recorded test payments · All time
      </p>

      {/* CHART CONTROLS */}

      <div
        className="
          mt-6 inline-flex flex-wrap
          gap-1 rounded-2xl
          border border-stone-400/30 p-1
        "
      >
        <button
          type="button"
          aria-pressed={mode === "amount"}
          onClick={() => setMode("amount")}
          className={`rounded-xl px-4 py-2 text-sm
            font-semibold transition-colors ${
              mode === "amount" ? "bg-[#B9165D] text-white" : ""
            }`}
        >
          Amount
        </button>

        <button
          type="button"
          aria-pressed={mode === "count"}
          onClick={() => setMode("count")}
          className={`rounded-xl px-4 py-2 text-sm
            font-semibold transition-colors ${
              mode === "count" ? "bg-[#B9165D] text-white" : ""
            }`}
        >
          Transactions
        </button>
      </div>

      {/* TOTAL */}

      <div className="mt-7" aria-live="polite">
        <p className="text-sm opacity-75">
          {mode === "amount"
            ? "Total test payment value"
            : "Total recorded transactions"}
        </p>

        <p
          className="mt-2 tabular-nums"
          style={{
            fontSize: "34px",
            fontWeight: 700,
            lineHeight: 1.2,
          }}
        >
          {mode === "amount" ? money(totalAmount) : totalCount}
        </p>
      </div>

      {/* PLAN DISTRIBUTION */}

      <div className="mt-8 space-y-7">
        {plans.map((plan) => {
          const value =
            mode === "amount" ? plan.total_pesewas : plan.payment_count;

          const percentage = total > 0 ? (value / total) * 100 : 0;

          return (
            <div key={plan.plan_code}>
              <div
                className="
                  flex flex-wrap items-center
                  justify-between gap-2
                "
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{
                      backgroundColor: colours[plan.plan_code] ?? "#78716c",
                    }}
                  />

                  <strong>{plan.plan_name}</strong>
                </div>

                <strong className="tabular-nums">
                  {mode === "amount" ? money(value) : value}
                </strong>
              </div>

              {/* ANIMATED BAR */}

              <div
                className="
                  mt-3 h-3 overflow-hidden
                  rounded-full bg-stone-400/20
                "
                role="meter"
                aria-label={plan.plan_name}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Number(percentage.toFixed(1))}
              >
                <div
                  className="
                    h-full rounded-full
                    transition-[width]
                    duration-500 ease-out
                    motion-reduce:transition-none
                  "
                  style={{
                    width: `${percentage}%`,
                    backgroundColor: colours[plan.plan_code] ?? "#78716c",
                  }}
                />
              </div>

              <div
                className="
                  mt-2 flex justify-between
                  gap-3 text-sm opacity-75
                "
              >
                <span>
                  {plan.payment_count}{" "}
                  {plan.payment_count === 1 ? "payment" : "payments"}
                </span>

                <span>{percentage.toFixed(1)}%</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* BILLING CYCLE DISTRIBUTION */}

      <div className="mt-8 border-t border-stone-400/30 pt-6">
        <strong className="text-lg">Billing cycle breakdown</strong>

        <div
          className="
            mt-5 grid gap-4
            sm:grid-cols-2
          "
        >
          <div
            className="
              rounded-2xl border
              border-stone-400/30 p-5
            "
          >
            <p className="text-sm opacity-75">Monthly plans</p>

            <p className="mt-2 text-xl font-bold">{money(monthly)}</p>

            <p className="mt-2 text-sm opacity-75">
              {totalAmount > 0
                ? ((monthly / totalAmount) * 100).toFixed(1)
                : "0.0"}
              % of test payment value
            </p>
          </div>

          <div
            className="
              rounded-2xl border
              border-stone-400/30 p-5
            "
          >
            <p className="text-sm opacity-75">Annual plans</p>

            <p className="mt-2 text-xl font-bold">{money(annual)}</p>

            <p className="mt-2 text-sm opacity-75">
              {totalAmount > 0
                ? ((annual / totalAmount) * 100).toFixed(1)
                : "0.0"}
              % of test payment value
            </p>
          </div>
        </div>
      </div>

      <p className="mt-6 text-sm opacity-75">
        Test mode · These figures are excluded from actual subscription revenue.
      </p>
    </section>
  );
}

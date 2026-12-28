"use client";

import "./workspace-v80.css";
import { useActionState } from "react";

import { loadCustomerActivity } from "@/app/admin/customerActivity";

type Activity = {
  channel: string;
  records: number;
  completed: number;
  cancelled: number;
  missed: number;
  other: number;
  replacements: number;
  latest: string | null;
};

type Result = {
  records: Activity[];
  error: boolean;
} | null;

const date = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Accra",
});

export default function AdminCustomerActivity({
  customer,
}: {
  customer: string;
}) {
  const [result, action, pending] = useActionState<Result, FormData>(
    async () => {
      return loadCustomerActivity(customer);
    },
    null,
  );

  return (
    <div
      className="
        v80CustomerActivity mt-6 border-t
        border-stone-400/30 pt-5
      "
    >
      <strong className="text-base">Customer activity</strong>

      <p className="mt-2 text-sm opacity-75">
        All-time appointments and queue activity
      </p>

      {/* LOAD CUSTOMER STATISTICS */}

      <form action={action} className="mt-4">
        <button
          type="submit"
          disabled={pending}
          className="btn accent disabled:opacity-50"
        >
          {pending
            ? "Loading activity…"
            : result
              ? "Refresh activity"
              : "View customer activity"}
        </button>
      </form>

      {result?.error && (
        <p role="alert" className="mt-4">
          Couldn’t load customer activity.
        </p>
      )}

      {/* ACTIVITY RESULTS */}

      {result && !result.error && (
        <div
          aria-live="polite"
          className="
            mt-5 grid gap-4
            lg:grid-cols-2
          "
        >
          {result.records.map((item) => {
            const statistics = [
              {
                label: "Total records",
                value: item.records,
              },
              {
                label: "Completed",
                value: item.completed,
              },
              {
                label: "Cancelled",
                value: item.cancelled,
              },
              {
                label: "Missed",
                value: item.missed,
              },
              {
                label: "Other statuses",
                value: item.other,
              },
            ];

            return (
              <div
                key={item.channel} data-d90-channel=""
                className="
                  rounded-2xl border
                  border-stone-400/30
                  p-5
                "
              >
                <strong className="text-lg">{item.channel}</strong>

                <dl
                  className="
                    mt-4 divide-y
                    divide-stone-400/30
                  "
                >
                  {statistics.map((stat) => (
                    <div
                      key={stat.label}
                      className="
                        flex items-center
                        justify-between gap-3
                        py-3 text-sm
                      "
                    >
                      <dt>{stat.label}</dt>

                      <dd className="font-bold tabular-nums">{stat.value}</dd>
                    </div>
                  ))}

                  {item.channel === "Queue tickets" && (
                    <div
                      className="
                        flex items-center
                        justify-between gap-3
                        py-3 text-sm
                      "
                    >
                      <dt>Replacement tickets</dt>

                      <dd className="font-bold">{item.replacements}</dd>
                    </div>
                  )}
                </dl>

                <p className="mt-4 text-xs opacity-75">
                  Latest record ·{" "}
                  {item.latest
                    ? date.format(new Date(item.latest))
                    : "No activity"}
                </p>
              </div>
            );
          })}

          {!result.records.length && (
            <p className="d90Empty" role="status">Account unavailable.</p>
          )}
        </div>
      )}

      {result && !result.error && result.records.length > 0 && (
        <p className="mt-4 text-xs opacity-75">
          GMT · Replacement tickets are included in total queue records.
        </p>
      )}
    </div>
  );
}

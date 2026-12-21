"use client";

import { useActionState } from "react";

type Adjustment = {
  adjustment_id: string;
  administrator_id: string;
  action_type: string;
  previous_end: string | null;
  new_end: string;
  days_added: number;
  reason: string;
  granted_plan: string | null;
  created_at: string;
};

type HistoryResult = {
  records: Adjustment[];
  error: boolean;
} | null;

const date = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Accra",
});

export default function AdminAdjustmentHistory({
  loadAction,
}: {
  loadAction: () => Promise<HistoryResult>;
}) {
  const [result, action, pending] = useActionState(loadAction, null);

  return (
    <details className="mt-5 border-t border-stone-400/30 pt-5">
      <summary className="cursor-pointer font-semibold">
        Subscription adjustment history
      </summary>

      <form action={action} className="mt-4">
        <button
          type="submit"
          disabled={pending}
          className="btn accent disabled:opacity-50"
        >
          {pending ? "Loading..." : result ? "Refresh history" : "Load history"}
        </button>
      </form>

      {result?.error && (
        <p role="alert" className="mt-4">
          Couldn’t load adjustment history.
        </p>
      )}

      {result && !result.error && (
        <div className="mt-5" aria-live="polite">
          <p className="text-sm opacity-70">
            Latest 20 adjustments · Ghana time
          </p>

          {result.records.length === 0 ? (
            <p className="mt-4">No subscription adjustments recorded.</p>
          ) : (
            <div className="divide-y divide-stone-400/30">
              {result.records.map((item) => (
                <article key={item.adjustment_id} className="py-5">
                  <strong>
                    {item.action_type === "trial_extension"
                      ? "Free trial extended"
                      : item.action_type === "complimentary_grant"
                        ? "Complimentary access granted"
                        : item.action_type}
                  </strong>

                  <p className="mt-2 text-sm">
                    {date.format(new Date(item.created_at))}
                  </p>

                  {item.granted_plan && (
                    <p className="mt-3">
                      Plan granted ·{" "}
                      <strong className="capitalize">
                        {item.granted_plan}
                      </strong>
                    </p>
                  )}

                  <p className="mt-3">Days added · {item.days_added}</p>

                  <p>
                    Previous expiry ·{" "}
                    {item.previous_end
                      ? date.format(new Date(item.previous_end))
                      : "No previous subscription"}
                  </p>

                  <p>New expiry · {date.format(new Date(item.new_end))}</p>

                  <p className="mt-3 wrap-anywhere">Reason · {item.reason}</p>

                  <p className="mt-3 text-xs wrap-anywhere opacity-70">
                    Administrator ID · {item.administrator_id}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </details>
  );
}

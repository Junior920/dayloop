"use client";

import { useActionState } from "react";
import { businessControl } from "@/app/admin/businessControl";

// GHANA DATE AND TIME

function date(value: string) {
  return new Date(value).toLocaleString("en-GB", {
    timeZone: "Africa/Accra",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

// BUSINESS MANAGEMENT

export default function AdminBusinessControl({
  businessId,
  name,
}: {
  businessId: string;
  name: string;
}) {
  const [{ controls, message }, submit, pending] = useActionState(
    businessControl.bind(null, businessId),
    {
      controls: null,
      message: "",
    },
  );

  const active = controls?.active;

  const current = controls?.history.find((h) => h.status === "Suspended");

  const label = active ? "Reactivate business" : "Suspend business";

  return (
    <section
      className="
        v80BusinessControl mt-5 grid gap-4
        border-t border-stone-400/30
        pt-5
      "
    >
      <strong>Business management</strong>

      {/* LOAD BUSINESS CONTROLS */}

      <form action={submit}>
        <input type="hidden" name="action" value="view" />

        <button className="btn accent" disabled={pending}>
          {pending
            ? "Please wait…"
            : controls
              ? "Refresh controls"
              : "Load controls"}
        </button>
      </form>

      {message && (
        <p role="status" className="text-sm font-medium">
          {message}
        </p>
      )}

      {controls && (
        <>
          {/* CURRENT SUSPENSION STATUS */}

          <span
            className={
              "w-fit rounded-full px-3 py-1 text-sm font-semibold " +
              (active
                ? "bg-red-100 text-red-900"
                : "bg-emerald-100 text-emerald-900")
            }
          >
            {active ? "Business suspended" : "No active suspension"}
          </span>

          {current && (
            <div
              className="
                grid gap-2 rounded-xl
                border border-red-400/30
                p-4 text-sm
              "
            >
              <p>Suspended · {date(current.started_at)}</p>

              <p>
                {current.ends_at
                  ? "Ends · " + date(current.ends_at) + " · GMT"
                  : "Indefinite suspension"}
              </p>

              <p className="wrap-anywhere">Reason · {current.reason}</p>
            </div>
          )}

          {/* SUSPEND OR REACTIVATE */}

          <details key={controls.version}>
            <summary
              className={
                "cursor-pointer font-semibold " +
                (active ? "text-emerald-700" : "text-red-600")
              }
            >
              {label}
            </summary>

            <form
              action={submit}
              className="
                mt-4 rounded-2xl
                border border-stone-400/30
                p-5
              "
            >
              <input
                type="hidden"
                name="action"
                value={active ? "lift" : "suspend"}
              />

              <input type="hidden" name="version" value={controls.version} />

              <fieldset disabled={pending} className="grid min-w-0 gap-4">
                <strong className="wrap-anywhere">{name}</strong>

                <p className="text-sm opacity-80">
                  {active
                    ? "Existing publication, booking and queue settings will apply again."
                    : "This hides the business and blocks new bookings and queue entries across all branches."}{" "}
                  The owner account, subscription and existing visits stay
                  unchanged.
                </p>

                {/* SUSPENSION DURATION */}

                {!active && (
                  <label className="grid gap-2">
                    Suspension duration
                    <select
                      name="days"
                      required
                      defaultValue=""
                      className="
                        w-full rounded-xl
                        border border-stone-400/50
                        bg-transparent p-3
                      "
                    >
                      <option value="" disabled>
                        Select duration
                      </option>

                      <option value="1">24 hours</option>
                      <option value="3">3 days</option>
                      <option value="7">7 days</option>
                      <option value="30">30 days</option>
                      <option value="90">90 days</option>
                      <option value="0">Indefinite</option>
                    </select>
                  </label>
                )}

                {/* REASON */}

                <label className="grid gap-2">
                  Reason for {active ? "reactivation" : "suspension"}
                  <textarea
                    name="reason"
                    required
                    minLength={5}
                    maxLength={500}
                    rows={4}
                    placeholder={
                      active
                        ? "Explain why this business is being reactivated"
                        : "Explain why this business is being suspended"
                    }
                    className="
                      w-full rounded-xl
                      border border-stone-400/50
                      bg-transparent p-3
                    "
                  />
                </label>

                {/* CONFIRMATION */}

                <label
                  className="
                    flex items-start gap-2
                    text-sm
                  "
                >
                  <input
                    type="checkbox"
                    name="confirm"
                    required
                    className="mt-1"
                  />
                  I confirm this action and understand it will be recorded.
                </label>

                <button
                  className="btn w-fit text-white"
                  style={{
                    backgroundColor: active ? "#047857" : "#b91c1c",
                  }}
                >
                  {pending
                    ? "Processing…"
                    : active
                      ? "Confirm reactivation"
                      : "Confirm suspension"}
                </button>
              </fieldset>
            </form>
          </details>

          {/* SUSPENSION HISTORY */}

          <details
            className="
              border-t border-stone-400/30
              pt-4 text-sm
            "
          >
            <summary className="cursor-pointer font-semibold">
              Suspension history
            </summary>

            <p className="my-3 opacity-70">Latest 10 records · GMT</p>

            {!controls.history.length && <p>No suspensions recorded.</p>}

            {controls.history.map((h) => (
              <div
                key={h.id}
                className="
                  grid gap-2 wrap-anywhere
                  border-t border-stone-400/30
                  py-4
                "
              >
                <strong
                  className={
                    h.status === "Suspended"
                      ? "text-red-600"
                      : h.status === "Reactivated"
                        ? "text-emerald-700"
                        : "opacity-70"
                  }
                >
                  {h.status}
                </strong>

                <p>Started · {date(h.started_at)}</p>

                <p>
                  Scheduled end · {h.ends_at ? date(h.ends_at) : "Indefinite"}
                </p>

                <p>Reason · {h.reason}</p>

                {h.lifted_at && (
                  <>
                    <p>Reactivated · {date(h.lifted_at)}</p>

                    <p>Reactivation reason · {h.lift_reason}</p>
                  </>
                )}
              </div>
            ))}
          </details>
        </>
      )}
    </section>
  );
}

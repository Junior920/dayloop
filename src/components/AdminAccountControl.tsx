"use client";

import { useActionState } from "react";

import { manageAccount } from "@/app/admin/accountControl";

const date = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Accra",
});

export default function AdminAccountControl({
  accountId,
  email,
}: {
  accountId: string;
  email: string | null;
}) {
  const [result, action, pending] = useActionState(
    manageAccount.bind(null, accountId),
    {
      account: null,
      message: "",
    },
  );

  const account = result.account;

  return (
    <div
      className="
        mt-6 border-t
        border-stone-400/30 pt-5
      "
    >
      <strong className="text-lg">Account management</strong>

      <form action={action} className="mt-4">
        <input type="hidden" name="action" value="view" />

        <button
          type="submit"
          disabled={pending}
          className="btn accent disabled:opacity-50"
        >
          {pending
            ? "Loading..."
            : account
              ? "Refresh controls"
              : "Manage account"}
        </button>
      </form>

      <p role="status" className="mt-4 font-semibold">
        {result.message}
      </p>

      {account && (
        <>
          {/* CURRENT ACCOUNT STATUS */}

          <div className="mt-5">
            <span
              className={
                account.active
                  ? "rounded-full bg-red-100 px-3 py-1 text-sm font-bold text-red-800"
                  : "rounded-full bg-green-100 px-3 py-1 text-sm font-bold text-green-800"
              }
            >
              {account.active ? "Suspended" : "No active suspension"}
            </span>
          </div>

          {/* PROTECTED ADMINISTRATORS */}

          {account.protected ? (
            <p className="mt-5 text-sm">
              Protected administrator account. Suspension is unavailable.
            </p>
          ) : (
            <details key={account.version} className="mt-6">
              <summary
                className={
                  account.active
                    ? "cursor-pointer font-semibold text-green-700"
                    : "cursor-pointer font-semibold text-red-600"
                }
              >
                {account.active ? "Reactivate account" : "Suspend account"}
              </summary>

              {/* ADMINISTRATIVE ACTION FORM */}

              <form
                action={action}
                className="
                  mt-4 rounded-2xl
                  border border-stone-400/30
                  p-5
                "
              >
                <input
                  type="hidden"
                  name="action"
                  value={account.active ? "lift" : "suspend"}
                />

                <input type="hidden" name="version" value={account.version} />

                <p className="wrap-anywhere font-bold">{email ?? accountId}</p>

                {!account.active && (
                  <label className="mt-5 block">
                    Suspension duration
                    <select
                      name="days"
                      required
                      defaultValue=""
                      className="
                        mt-2 block w-full
                        rounded-xl border
                        border-stone-400 p-3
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

                <label className="mt-5 block">
                  {account.active
                    ? "Reason for reactivation"
                    : "Reason for suspension"}

                  <textarea
                    name="reason"
                    required
                    minLength={5}
                    maxLength={500}
                    rows={4}
                    placeholder="Explain this administrative decision"
                    className="
                      mt-2 block w-full
                      rounded-xl border
                      border-stone-400 p-3
                    "
                  />
                </label>

                <label
                  className="
                    mt-5 flex items-start
                    gap-3 text-sm
                  "
                >
                  <input
                    type="checkbox"
                    name="confirm"
                    required
                    className="mt-1"
                  />

                  <span>
                    I confirm this action and understand that it will be
                    recorded.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={pending}
                  className={`
                    mt-5 rounded-full
                    px-5 py-3 font-semibold
                    text-white disabled:opacity-50
                    ${account.active ? "bg-green-700" : "bg-red-700"}
                  `}
                >
                  {pending
                    ? "Processing..."
                    : account.active
                      ? "Confirm reactivation"
                      : "Confirm suspension"}
                </button>
              </form>
            </details>
          )}

          {/* SUSPENSION HISTORY */}

          <details
            className="
              mt-6 border-t
              border-stone-400/30 pt-5
            "
          >
            <summary className="cursor-pointer font-semibold">
              Suspension history
            </summary>

            {!account.history.length && (
              <p className="mt-4 text-sm">No suspension history.</p>
            )}

            <div className="divide-y divide-stone-400/30">
              {account.history.map((item) => (
                <article key={item.id} className="space-y-3 py-5 text-sm">
                  <strong>Suspension recorded</strong>

                  <p>Started · {date.format(new Date(item.started_at))}</p>

                  <p>
                    Scheduled expiry ·{" "}
                    {item.ends_at
                      ? date.format(new Date(item.ends_at))
                      : "Indefinite"}
                  </p>

                  <p className="wrap-anywhere">Reason · {item.reason}</p>

                  <p className="wrap-anywhere text-xs">
                    Administrator · {item.suspended_by}
                  </p>

                  {item.lifted_at && (
                    <>
                      <p>
                        Reactivated · {date.format(new Date(item.lifted_at))}
                      </p>

                      <p className="wrap-anywhere">
                        Reactivation reason · {item.lift_reason}
                      </p>

                      <p className="wrap-anywhere text-xs">
                        Reactivated by · {item.lifted_by}
                      </p>
                    </>
                  )}
                </article>
              ))}
            </div>

            <p className="mt-4 text-xs opacity-70">
              Latest 10 records · Ghana time
            </p>
          </details>
        </>
      )}
    </div>
  );
}

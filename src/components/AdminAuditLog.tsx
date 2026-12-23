"use client";

import { useActionState } from "react";
import { loadAudit } from "@/app/admin/audit";

// GHANA DATE AND TIME

const format = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Accra",
});

function date(value: string) {
  return format.format(new Date(value));
}

type State = Awaited<ReturnType<typeof loadAudit>>;

// ADMINISTRATOR ACTIVITY LOG

export default function AdminAuditLog({ initial }: { initial: State }) {
  const [state, submit, pending] = useActionState(loadAudit, initial);

  const { scope, search, page, total, records, error } = state;

  return (
    <section
      id="audit"
      aria-busy={pending}
      className="
        mt-8 rounded-2xl
        border border-stone-400/30
        p-5 sm:p-6
      "
    >
      {/* HEADER */}

      <span
        className="
          text-xs font-bold
          uppercase tracking-widest
        "
        style={{ color: "#B9165D" }}
      >
        Dayloop · Administration
      </span>

      <h2
        style={{
          fontSize: 22,
          fontWeight: 700,
          lineHeight: 1.3,
          letterSpacing: "-0.025em",
          marginTop: 12,
          marginBottom: 8,
        }}
      >
        Administrator activity log
      </h2>

      <p className="mt-2 text-sm opacity-70">
        Administrative actions · Newest first · Ghana time
      </p>

      {/* SEARCH AND FILTERS */}

      <form
        action={submit}
        key={JSON.stringify([scope, search, page])}
        className="
          my-5 flex flex-wrap
          items-center gap-3
        "
      >
        <input
          name="q"
          defaultValue={search}
          maxLength={100}
          aria-label="Search administrator activity"
          placeholder="Name, email, ID, action or reason"
          className="
            min-w-0 flex-1 basis-64
            rounded-xl border
            border-stone-400/50
            bg-transparent p-3
          "
        />

        <select
          name="scope"
          defaultValue={scope}
          aria-label="Activity category"
          className="
            rounded-xl border
            border-stone-400/50
            bg-transparent p-3
          "
        >
          <option value="all">All activity</option>
          <option value="account">Accounts</option>
          <option value="business">Businesses</option>
          <option value="subscription">Subscriptions</option>
        </select>

        <button disabled={pending} className="btn accent">
          Search
        </button>

        <button
          disabled={pending}
          name="clear"
          value="yes"
          className="underline"
        >
          Clear
        </button>
      </form>

      {/* RESULT COUNT */}

      <p role="status" className="mb-3 text-sm opacity-75">
        {pending
          ? "Loading activity…"
          : error
            ? "Could not load activity. Try again."
            : !total
              ? "No matching actions."
              : total + (total === 1 ? " action" : " actions")}
      </p>

      {/* AUDIT RECORDS */}

      {records.map((r) => (
        <article
          key={[r.scope, r.source_id, r.action].join("/")}
          className="
            grid gap-3
            border-t border-stone-400/30
            py-5 text-sm wrap-anywhere
          "
        >
          <div
            className="
              flex flex-wrap items-center
              justify-between gap-2
            "
          >
            <strong className="text-base">
              {r.target_name || r.target_id}
            </strong>

            {/* ACTION BADGE */}

            <span
              className={
                "rounded-full px-3 py-1 text-xs font-bold capitalize " +
                (r.scope === "subscription"
                  ? "bg-amber-100 text-amber-900"
                  : r.action === "suspended"
                    ? "bg-red-100 text-red-900"
                    : "bg-emerald-100 text-emerald-900")
              }
            >
              {r.scope} · {r.action.replace(/_/g, " ")}
            </span>
          </div>

          <p>{date(r.occurred_at)}</p>

          <p className="opacity-75">
            Administrator · {r.actor_email || r.actor_id}
          </p>

          {/* EXPANDABLE ACTION DETAILS */}

          <details>
            <summary className="cursor-pointer font-semibold">
              Action details
            </summary>

            <div
              className="
                mt-3 grid gap-3
                rounded-xl border
                border-stone-400/30 p-4
              "
            >
              <p>
                <strong>Reason</strong>
              </p>

              <p>{r.reason}</p>

              {/* SUSPENSION INFORMATION */}

              {r.action === "suspended" && (
                <p>
                  Scheduled end ·{" "}
                  {r.scheduled_end ? date(r.scheduled_end) : "Indefinite"}
                </p>
              )}

              {/* SUBSCRIPTION INFORMATION */}

              {r.adjustment && (
                <>
                  {r.adjustment.plan && (
                    <p className="capitalize">Plan · {r.adjustment.plan}</p>
                  )}

                  {r.adjustment.days != null && (
                    <p>Days added · {r.adjustment.days}</p>
                  )}

                  {r.adjustment.previous_end && (
                    <p>Previous end · {date(r.adjustment.previous_end)}</p>
                  )}

                  {r.adjustment.new_end && (
                    <p>New end · {date(r.adjustment.new_end)}</p>
                  )}
                </>
              )}

              {/* RECORD IDENTIFICATION */}

              <div
                className="
                  grid gap-2
                  border-t border-stone-400/30
                  pt-3 text-xs opacity-75
                "
              >
                <p>Administrator ID · {r.actor_id}</p>

                <p>Target ID · {r.target_id}</p>

                <p>Source record · {r.source_id}</p>
              </div>
            </div>
          </details>
        </article>
      ))}

      {/* PAGINATION AND REFRESH */}

      <form
        action={submit}
        className="
          mt-4 flex flex-wrap
          items-center gap-4
          border-t border-stone-400/30
          pt-5 text-sm
        "
      >
        <input type="hidden" name="q" value={search} />

        <input type="hidden" name="scope" value={scope} />

        <button
          name="page"
          value={page}
          disabled={pending}
          className="btn outline"
        >
          Refresh activity
        </button>

        {page > 1 && (
          <button
            name="page"
            value={page - 1}
            disabled={pending}
            className="underline"
          >
            ← Previous
          </button>
        )}

        {total > 20 && (
          <span>
            Page {page} of {Math.ceil(total / 20)}
          </span>
        )}

        {page * 20 < total && (
          <button
            name="page"
            value={page + 1}
            disabled={pending}
            className="ml-auto underline"
          >
            Next →
          </button>
        )}
      </form>
    </section>
  );
}

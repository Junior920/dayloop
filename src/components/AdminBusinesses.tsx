import AdminBusinessControl from "./AdminBusinessControl";
import AdminComplimentary from "./AdminComplimentary";
import AdminAdjustmentHistory from "./AdminAdjustmentHistory";
import AdminTrial from "@/components/AdminTrial";
import { revalidatePath } from "next/cache";
import Link from "next/link";
import { client } from "@/lib/auth";

type Business = {
  business_id: string;
  business_name: string;
  registered_at: string;
  plan_code: string | null;
  subscription_status: string;
  period_end: string | null;
  branch_count: number;
  worker_count: number;
  total_count: number;
};

const date = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Africa/Accra",
});

const labels: Record<string, string> = {
  trialing: "Free trial",
  complimentary: "Complimentary access",
  active: "Active",
  grace: "Grace period",
  expired: "Expired",
  cancelled: "Cancelled",
  unassigned: "No plan",
};

// EXTEND BUSINESS FREE TRIAL

// LOAD SUBSCRIPTION ADJUSTMENT HISTORY

async function loadAdjustmentHistory(business: string) {
  "use server";

  const db = await client(true);

  const { data, error } = await db.rpc("admin_adjustment_history", {
    p_business: business,
  });

  if (error || !Array.isArray(data)) {
    return {
      records: [],
      error: true,
    };
  }

  return {
    records: data,
    error: false,
  };
}

// GRANT COMPLIMENTARY SUBSCRIPTION

async function grantComplimentary(
  business: string,
  expectedEnd: string | null,
  _previous: string,
  form: FormData,
) {
  "use server";

  const plan = String(form.get("plan") ?? "");

  const days = Number(form.get("days"));

  const reason = String(form.get("reason") ?? "").trim();

  if (
    !["starter", "standard", "professional"].includes(plan) ||
    !Number.isInteger(days) ||
    days < 1 ||
    days > 90 ||
    reason.length < 5 ||
    reason.length > 500 ||
    form.get("confirm") !== "on"
  ) {
    return "Check the plan, duration and reason.";
  }

  const db = await client(true);

  const { data, error } = await db.rpc("admin_grant_complimentary", {
    p_business: business,
    p_plan: plan,
    p_days: days,
    p_reason: reason,
    p_expected_end: expectedEnd,
  });

  if (error) {
    return "Couldn’t confirm the grant. Refresh before retrying.";
  }

  switch (data) {
    case "granted":
      revalidatePath("/admin");
      revalidatePath("/dashboard");

      return "Complimentary access granted.";

    case "capacity":
      return "This business exceeds the selected plan’s limits.";

    case "changed":
      return "Subscription changed. Refresh before continuing.";

    case "ineligible":
      return "This subscription is protected from replacement.";

    case "denied":
      return "Administrator access required.";

    case "invalid":
      return "Check the selected plan and grant details.";

    default:
      return "Unable to grant complimentary access.";
  }
}

async function extendTrial(
  business: string,
  expectedEnd: string,
  _previous: string,
  form: FormData,
) {
  "use server";

  const db = await client(true);

  const days = Number(form.get("days"));

  const reason = String(form.get("reason") ?? "").trim();

  if (
    !form.has("confirm") ||
    !Number.isInteger(days) ||
    days < 1 ||
    days > 90 ||
    reason.length < 5 ||
    reason.length > 500
  ) {
    return "Check the extension days and reason.";
  }

  const { data, error } = await db.rpc("admin_extend_trial", {
    p_business: business,
    p_days: days,
    p_reason: reason,
    p_expected_end: expectedEnd,
  });

  if (error) {
    return "Extension unconfirmed. Refresh before retrying.";
  }

  if (data === "denied") {
    return "Administrator permission required.";
  }

  if (data === "ineligible") {
    return "This business has no active free trial.";
  }

  if (data === "changed") {
    return "Subscription already changed. Refresh the page.";
  }

  if (data !== "extended") {
    return "Unable to extend this trial.";
  }

  revalidatePath("/admin");
  revalidatePath("/dashboard");

  return "Trial extended.";
}

export default async function AdminBusinesses({
  search,
  page,
  isSuperAdmin,
}: {
  search: string;
  page: number;
  isSuperAdmin: boolean;
}) {
  const db = await client();

  const { data, error } = await db.rpc("admin_business_directory", {
    p_search: search,
    p_page: page,
  });

  if (error) {
    return <p role="alert">Couldn’t load the business directory.</p>;
  }

  const businesses = (data ?? []) as Business[];

  const total = Number(businesses[0]?.total_count ?? 0);

  const pageLink = (number: number) =>
    "/admin?" +
    new URLSearchParams({
      search,
      page: String(number),
    }).toString() +
    "#businesses";

  return (
    <section
      id="businesses"
      className="
        mt-8 rounded-2xl
        border border-stone-400/30
        p-6
      "
    >
      <h2
        style={{
          fontSize: "22px",
          fontWeight: 700,
          lineHeight: 1.3,
          margin: 0,
        }}
      >
        Business directory
      </h2>

      {/* BUSINESS SEARCH */}

      <form
        action="/admin?section=businesses#businesses"
        method="get"
        className="my-5 flex flex-wrap gap-3"
      >
        <input
          key={search}
          name="search"
          defaultValue={search}
          maxLength={100}
          placeholder="Search businesses"
          aria-label="Search businesses"
          className="
            min-w-0 flex-1
            rounded-xl border
            border-stone-400/50
            bg-transparent p-3
          "
        />

        <button className="btn accent">Search</button>

        {search && (
          <Link href="/admin?section=businesses#businesses" className="self-center underline">
            Clear
          </Link>
        )}
      </form>

      {/* RESULTS */}

      {!businesses.length ? (
        <p>No businesses found on this page.</p>
      ) : (
        <>
          <p className="text-sm opacity-70">
            {total} {total === 1 ? "business" : "businesses"}
          </p>

          <div className="divide-y divide-stone-400/30">
            {businesses.map((b) => (
              <article key={b.business_id} className="py-5">
                <div
                  className="
                    flex flex-wrap
                    justify-between gap-3
                  "
                >
                  <strong className="text-lg wrap-anywhere">
                    {b.business_name}
                  </strong>

                  <span className="text-sm font-semibold">
                    {labels[b.subscription_status] ?? "Unknown"}
                  </span>
                </div>

                <p className="mt-2 text-sm capitalize">
                  {b.plan_code ?? "No plan selected"}
                </p>

                <p className="mt-1 text-sm">
                  Branches {b.branch_count}
                  {" · "}
                  Active workers {b.worker_count}
                </p>

                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer font-semibold">
                    Business details
                  </summary>

                  <div className="mt-3 grid gap-2">
                    <p>Registered · {date.format(new Date(b.registered_at))}</p>

                    <p>
                      Period ends ·{" "}
                      {b.period_end
                        ? date.format(new Date(b.period_end))
                        : "No billing period"}
                    </p>

                    <p className="wrap-anywhere">
                      Business ID · {b.business_id}
                    </p>
                  </div>
                </details>

                {/* BUSINESS SUSPENSION MANAGEMENT */}

                <AdminBusinessControl
                  key={"business-control-" + b.business_id}
                  businessId={b.business_id}
                  name={b.business_name}
                />

                {/* SUPER ADMIN SUBSCRIPTION CONTROLS */}

                {isSuperAdmin && (
                  <>
                    {/* TRIAL EXTENSION */}

                    {b.subscription_status === "trialing" && b.period_end && (
                      <AdminTrial
                        name={b.business_name}
                        end={b.period_end}
                        extendAction={extendTrial.bind(
                          null,
                          b.business_id,
                          b.period_end,
                        )}
                      />
                    )}

                    {/* COMPLIMENTARY SUBSCRIPTIONS */}

                    {["unassigned", "expired"].includes(
                      b.subscription_status,
                    ) ? (
                      <AdminComplimentary
                        key={"grant-" + b.business_id}
                        name={b.business_name}
                        grantAction={grantComplimentary.bind(
                          null,
                          b.business_id,
                          b.period_end ?? null,
                        )}
                      />
                    ) : (
                      <p
                        className="
                          mt-5 border-t
                          border-stone-400/30
                          pt-5 text-sm opacity-70
                        "
                      >
                        Complimentary grants are available for businesses
                        without a plan or with expired access.
                      </p>
                    )}

                    {/* SUBSCRIPTION ADJUSTMENT HISTORY */}

                    <AdminAdjustmentHistory
                      key={b.business_id + (b.period_end ?? "")}
                      loadAction={loadAdjustmentHistory.bind(
                        null,
                        b.business_id,
                      )}
                    />
                  </>
                )}
              </article>
            ))}
          </div>
        </>
      )}

      {/* PAGINATION */}

      <div className="mt-4 flex justify-between gap-4">
        {page > 1 && (
          <Link href={pageLink(page - 1)} className="underline">
            ← Previous
          </Link>
        )}

        {page * 20 < total && (
          <Link href={pageLink(page + 1)} className="ml-auto underline">
            Next →
          </Link>
        )}
      </div>
    </section>
  );
}

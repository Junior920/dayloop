import "./owner-operations.css";
import TestAccess from "@/components/TestAccess";
import TestRecovery from "@/components/TestRecovery";
import { cache } from "react";
import PlanUsage from "@/components/PlanUsage";
import TestSchedule from "@/components/TestSchedule";
import PaymentHistory from "@/components/PaymentHistory";
import TestCheckout from "./TestCheckout";
import { client } from "@/lib/auth";
import { redirect } from "next/navigation";

// CURRENT SERVER REQUEST TIME

const requestTime = cache(() => Date.now());

// TEST SUBSCRIPTION ACCESS

async function preview(shop: string, _previous: string, form: FormData) {
  "use server";

  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PAYSTACK_MODE !== "test"
  ) {
    return "Simulator unavailable.";
  }

  const day = String(form.get("day") ?? "");

  if (day && !/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return "Choose a valid date.";
  }

  const db = await client();

  const { data, error } = await db
    .rpc("preview_test_access", {
      p_shop: shop,

      ...(day ? { p_at: day + "T12:00:00Z" } : {}),
    })
    .single();

  if (error || !data) {
    return "Couldn’t load the preview.";
  }

  const row = data as {
    state: string;
    plan: string | null;
    cycle: string | null;
    visits_allowed: boolean;
  };

  const when = day || "Now";

  if (row.state === "no_payment") {
    return when + " · No test period has started.";
  }

  return [
    when,
    row.plan,
    row.cycle,
    row.state,
    row.visits_allowed ? "New visits allowed" : "New visits restricted",
  ].join(" · ");
}

// START FREE TRIAL

async function startTrial(shop: string) {
  "use server";

  const db = await client(true);

  const { data, error } = await db.rpc("start_business_trial", {
    p_business: shop,
  });

  const path = "/dashboard?view=subscription&shop=" + encodeURIComponent(shop);

  redirect(error || data !== true ? path + "&trial=failed" : path);
}

// GHANA DATE FORMAT

const date = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Accra",
});

// GHANA CURRENCY FORMAT

function money(n: number) {
  return "GH₵" + (n / 100).toFixed(2);
}

// SUBSCRIPTION DASHBOARD

export default async function Subscription({
  shop,
  name,
  trial,
  checkout,
}: {
  shop: string;
  name: string;
  trial?: string;
  checkout?: string;
}) {
  const db = await client();

  const [info, plans] = await Promise.all([
    db
      .from("subscription_overview")
      .select("*")
      .eq("business_id", shop)
      .single(),

    db
      .from("subscription_plans")
      .select("*")
      .eq("published", true)
      .order("monthly_pesewas", {
        nullsFirst: false,
      }),
  ]);

  if (info.error || !info.data) {
    return (
      <p role="alert">Couldn’t load your subscription. Refresh to retry.</p>
    );
  }

  const s = info.data;

  const status = s.current_status;

  // SUBSCRIPTION COUNTDOWN

  const end = status === "grace" ? s.grace_ends_at : s.period_end;

  const days = end
    ? Math.ceil((Date.parse(end) - requestTime()) / 86400000)
    : 0;

  const period =
    status === "trialing"
      ? "Free trial"
      : status === "complimentary"
        ? "Complimentary access"
        : status === "grace"
          ? "Grace period"
          : "Billing period";

  const labels: Record<string, string> = {
    unassigned: "No plan selected",
    complimentary: "Complimentary access",
    trialing: "Free trial",
    active: "Active",
    grace: "Grace period",
    expired: "Expired",
    cancelled: "Cancelled",
  };

  const dates = [
    ["Period started", s.period_start],
    ["Period ends", s.period_end],
    ["Grace period ends", s.grace_ends_at],
  ];

  return (
    <section data-op11-billing=""
      className="dlPlanOverview 
        rounded-2xl
        border border-stone-400/30
        p-5 sm:p-7
      "
    >
      {/* CURRENT BUSINESS */}

      <p className="text-sm wrap-anywhere">{name}</p>

      {/* SUBSCRIPTION STATUS */}

      <h2 className="my-2 text-2xl font-bold">
        {labels[status] ?? "Unknown status"}
      </h2>

      {s.plan_code && (
        <p className="capitalize">
          {s.plan_code}

          {s.billing_cycle && " · " + s.billing_cycle}
        </p>
      )}

      {status === "unassigned" && (
        <p>No trial or billing period has started.</p>
      )}

      {/* TRIAL ERROR */}

      {trial === "failed" && status === "unassigned" && (
        <p role="alert">
          Couldn’t start the trial. Refresh to check availability.
        </p>
      )}

      {/* COMPLIMENTARY ACCESS */}

      {status === "complimentary" && (
        <div
          className="
      my-5 rounded-2xl
      border border-[#B9165D]/30
      bg-[#B9165D]/5 p-5
    "
        >
          <strong>Complimentary subscription</strong>

          <p className="mt-2 text-sm">
            Dayloop has granted your business complimentary access to this plan.
          </p>

          <p className="mt-2 text-sm">
            No payment is required during this period. Access expires
            automatically at the end of the complimentary period.
          </p>
        </div>
      )}

      {/* SUBSCRIPTION DATES */}

      {s.period_start && (
        <dl className="my-4 text-sm">
          {dates.map(
            ([label, value]) =>
              value && (
                <div
                  key={label}
                  className="
                    flex flex-wrap
                    justify-between
                    gap-2 py-1
                  "
                >
                  <dt>{label}</dt>

                  <dd>
                    {date.format(new Date(value))}
                    {" · GMT"}
                  </dd>
                </div>
              ),
          )}
        </dl>
      )}

      {/* PAYSTACK CHECKOUT FEEDBACK */}

      {/* SUBSCRIPTION USAGE */}

      {/* SUBSCRIPTION EXPIRY WARNING */}

      {["trialing", "active", "grace", "complimentary"].includes(status) &&
        days > 0 && (
          <p
            className="
        my-4 border-l-4
        border-[#B9165D] pl-3
      "
          >
            {period} ·{" "}
            {days === 1 ? "24 hours or less left" : days + " days left"}
            {days <= 7 && " · Review your subscription before the deadline."}
          </p>
        )}

      {status === "expired" && (
        <p>Access expired. Review your plan options below.</p>
      )}

      <PlanUsage
        shop={shop}
        status={s.current_status}
        plan={plans.data?.find((p) => p.code === s.plan_code)}
      />

      {checkout && (
        <p role="status" className="my-4 font-semibold">
          {checkout === "returned"
            ? "Returned from Paystack. Payment unverified. Your subscription is unchanged."
            : checkout === "busy"
              ? "Wait 30 seconds before another test."
              : checkout === "config"
                ? "Check your Paystack test settings."
                : "Couldn’t open checkout. Refresh and check the price before retrying."}
        </p>
      )}

      {/* AVAILABLE PLANS */}

      <h3
        className="
          mt-6 border-t
          border-stone-400/30
          pt-5 text-lg font-bold
        "
      >
        Available plans
      </h3>

      {plans.error ? (
        <p role="alert">Couldn’t load plans. Refresh to retry.</p>
      ) : !plans.data.length ? (
        <p>Plans and free trials aren’t available yet.</p>
      ) : (
        <ul data-op11-plans="" className="dlPlanGrid">
          {plans.data.map((p) => (
            <li key={p.code} data-selected={p.code === s.plan_code}>
              {/* PLAN NAME AND PRICE */}

              <div
                className="
                  flex flex-wrap
                  justify-between gap-2
                "
              >
                <strong>{p.name}{p.code === s.plan_code && <span className="dlPlanLabel">Assigned plan</span>}</strong>

                {p.custom_quote ? (
                  <span>Custom quote</span>
                ) : (
                  <div className="tabular-nums">
                    {p.monthly_pesewas != null && (
                      <div>
                        {money(p.monthly_pesewas)}
                        {" / month"}
                      </div>
                    )}

                    {p.annual_pesewas != null && (
                      <div>
                        {money(p.annual_pesewas)}
                        {" / year"}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* PLAN FEATURES */}

              <p className="text-sm">
                Workers {p.max_workers ?? "by agreement"}
                {" · "}
                Branches {p.max_branches ?? "by agreement"}
                {p.branch_desk && " · Branch desk"}
                {p.advanced_reports && " · Advanced reports"}
              </p>

              {/* PAYSTACK TEST CHECKOUT */}

              {!p.custom_quote && (
                <TestCheckout
                  shop={shop}
                  plan={p.code}
                  monthly={p.monthly_pesewas}
                  annual={p.annual_pesewas}
                />
              )}

              {/* FREE TRIAL ELIGIBILITY */}

              {status === "unassigned" &&
                !s.trial_started_at &&
                p.code === "professional" &&
                p.trial_months > 0 && (
                  <details className="mt-3">
                    <summary className="cursor-pointer font-semibold">
                      Try Professional free for {p.trial_months}{" "}
                      {p.trial_months === 1 ? "month" : "months"}
                    </summary>

                    <form action={startTrial.bind(null, shop)} className="mt-3">
                      <p>
                        The trial starts immediately for {name}. One trial per
                        business. No automatic charge.
                      </p>

                      <button className="btn accent mt-3" type="submit">
                        Start free trial
                      </button>
                    </form>
                  </details>
                )}
            </li>
          ))}
        </ul>
      )}
      {/* PAYMENT HISTORY */}

      {/* UPCOMING SUBSCRIPTION PERIODS */}

      {/* PAYMENT RECOVERY */}

      {/* TEST SUBSCRIPTION SIMULATOR */}

      {process.env.NODE_ENV === "development" &&
        process.env.PAYSTACK_MODE === "test" && (
          <TestAccess key={shop} previewAction={preview.bind(null, shop)} />
        )}

      <TestRecovery shop={shop} />

      {/* UPCOMING SUBSCRIPTION PERIODS */}

      <TestSchedule shop={shop} />

      {/* PAYMENT HISTORY */}

      <PaymentHistory shop={shop} name={name} />
    </section>
  );
}

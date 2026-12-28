import "./owner-operations.css";
import { CapacityCheck, PlanComparison } from "./WorkspaceTools";
import { Check, CreditCard, Store, UsersRound } from "lucide-react";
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

  const current = plans.data?.find((plan) => plan.code === s.plan_code);
  const running = ["trialing", "active", "grace", "complimentary"].includes(status);
  const from = Date.parse(status === "grace" ? s.period_end : s.period_start);
  const until = Date.parse(end);
  const elapsed = Number.isFinite(from) && Number.isFinite(until) && until > from
    ? Math.min(100, Math.max(0, (requestTime() - from) * 100 / (until - from)))
    : null;

  return (
    <section className="dpBilling v80Billing" data-op11-billing="">
      <div className="dpOverview">
        <div className="dpPass">
          <div className="dpRow">
            <span><CreditCard size={20} aria-hidden />{name}</span>
            <strong className="dpBadge">{labels[status] ?? "Unknown status"}</strong>
          </div>
          <h2>{current?.name ?? s.plan_code ?? "Choose a plan"}</h2>
          {s.billing_cycle && <p className="capitalize">{s.billing_cycle} billing</p>}
          {running && days > 0 && (
            <div className="dpRemaining">
              <div className="dpRow">
                <span>{period} remaining</span>
                <strong>{days === 1 ? "24 hours or less" : days + " days"}</strong>
              </div>
              {elapsed !== null && <div aria-hidden className="dpTrack">
                <div style={{width: (100 - elapsed) + "%"}} />
              </div>}
              {days <= 7 && <p>Review your plan before this period ends.</p>}
            </div>
          )}
          <dl>
            {dates.map(([label, value]) => value && Number.isFinite(Date.parse(value)) ? (
              <div key={label} className="dpRow">
                <dt>{label}</dt><dd>{date.format(new Date(value))} GMT</dd>
              </div>
            ) : null)}
          </dl>
          {status === "complimentary" && <p>Dayloop has granted you free access until this period ends. No payment is required.</p>}
          {status === "unassigned" && <p>No trial or billing period has started.</p>}
          {status === "expired" && <p>Access expired. Review your plan options below.</p>}
        </div>
        <div className="dpUsage">
          <PlanUsage shop={shop} status={s.current_status} plan={current} />
        </div>
      </div>
      {trial === "failed" && status === "unassigned" && (
        <p role="alert">Couldn’t start the trial. Refresh to check availability.</p>
      )}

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

      <div className="v85PlanTitle">
        <h2 id="plan-options">Compare plans</h2>
        <a href="#billing-records">Billing history ↓</a>
      </div>
      {plans.error ? (
        <p role="alert">Couldn’t load plans. Refresh to retry.</p>
      ) : !plans.data.length ? (
        <p>Plans and free trials aren’t available yet.</p>
      ) : (
        <PlanComparison>
        <ul className="dpPlans">
          {plans.data.map((p) => (
            <li key={p.code} data-selected={p.code === s.plan_code}>
              <div className="dpRow">
                <h3>{p.name}</h3>
                {p.code === s.plan_code && <span className="dpBadge"><Check size={15} aria-hidden />Assigned plan</span>}
              </div>
              <CapacityCheck workers={p.max_workers} branches={p.max_branches} />
              <div className="dpPrices">
                {p.custom_quote ? <strong>Custom quote</strong> : (
                  <>
                    <div className="w44Month">
                      {p.monthly_pesewas == null ? "Monthly price unavailable" :
                        <><strong>{money(p.monthly_pesewas)}</strong> / month</>}
                    </div>
                    <div className="w44Year">
                      {p.annual_pesewas == null ? "Annual price unavailable" : (
                        <>
                          <div><strong>{money(p.annual_pesewas)}</strong> / year</div>
                          <p>About {money(p.annual_pesewas / 12)} per month, billed yearly</p>
                        </>
                      )}
                    </div>
                    {p.annual_pesewas != null && p.monthly_pesewas != null &&
                      p.annual_pesewas < 12 * p.monthly_pesewas && (
                        <span>Save {money(12 * p.monthly_pesewas - p.annual_pesewas)} a year with annual billing</span>
                      )}
                  </>
                )}
              </div>
              <dl>
                <div className="dpRow"><dt><UsersRound size={17} aria-hidden />Workers</dt><dd>{p.max_workers ?? "By agreement"}</dd></div>
                <div className="dpRow"><dt><Store size={17} aria-hidden />Branches</dt><dd>{p.max_branches ?? "By agreement"}</dd></div>
              </dl>
              {(p.branch_desk || p.advanced_reports) && (
                <div className="dpFeatures">
                  {p.branch_desk && <span><Check size={16} aria-hidden />Branch desk</span>}
                  {p.advanced_reports && <span><Check size={16} aria-hidden />Advanced reports</span>}
                </div>
              )}

              {/* PAYSTACK TEST CHECKOUT */}

              {!p.custom_quote && (
                <div className="dpCheckout">
                  <TestCheckout
                  shop={shop}
                  plan={p.code}
                  monthly={p.monthly_pesewas}
                  annual={p.annual_pesewas}
                  />
                </div>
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
        </PlanComparison>
      )}
      <div className="dpLedger" id="billing-records">
        <h2>Billing and payments</h2>
      {process.env.NODE_ENV === "development" &&
        process.env.PAYSTACK_MODE === "test" && (
          <TestAccess key={shop} previewAction={preview.bind(null, shop)} />
        )}

      <TestRecovery shop={shop} />

      {/* UPCOMING SUBSCRIPTION PERIODS */}

      <TestSchedule shop={shop} />

      {/* PAYMENT HISTORY */}

      <PaymentHistory shop={shop} name={name} />
      </div>
    </section>
  );
}

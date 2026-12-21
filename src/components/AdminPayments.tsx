import AdminPaymentTrends from "./AdminPaymentTrends";
import AdminPlanChart from "./AdminPlanChart";
import { client } from "@/lib/auth";

// PAYMENT STATISTICS

type PaymentOverview = {
  live_reporting_available: boolean;
  test_payments: number;
  test_total_pesewas: number;
  test_month_pesewas: number;
  test_year_pesewas: number;
  test_businesses: number;
  monthly_payments: number;
  annual_payments: number;
  total_checkouts: number;
  unrecorded_checkouts: number;
  latest_payment: string | null;
};

// GHANA CURRENCY

function money(amount: number) {
  return (
    "GH₵" +
    (amount / 100).toLocaleString("en-GH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

// GHANA DATE

const date = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Accra",
});

// ADMINISTRATOR PAYMENT OVERVIEW

export default async function AdminPayments() {
  const db = await client();

  const [overview, analytics, trends] = await Promise.all([
    db.rpc("admin_payment_overview"),
    db.rpc("admin_plan_analytics"),
    db.rpc("admin_payment_trends"),
  ]);

  const { data, error } = overview;

  if (error) {
    return (
      <p role="alert" className="mt-8">
        Couldn’t load payment statistics.
      </p>
    );
  }

  if (!data) return null;

  const p = data as PaymentOverview;

  const amounts = [
    {
      label: "Total test payments",
      value: money(p.test_total_pesewas),
    },
    {
      label: "This month",
      value: money(p.test_month_pesewas),
    },
    {
      label: "This year",
      value: money(p.test_year_pesewas),
    },
  ];

  const statistics = [
    {
      label: "Checkout attempts",
      value: p.total_checkouts,
    },
    {
      label: "Recorded payments",
      value: p.test_payments,
    },
    {
      label: "Unrecorded checkouts",
      value: p.unrecorded_checkouts,
    },
    {
      label: "Businesses with test payments",
      value: p.test_businesses,
    },
    {
      label: "Monthly payments",
      value: p.monthly_payments,
    },
    {
      label: "Annual payments",
      value: p.annual_payments,
    },
  ];

  return (
    <>
      <section
        id="payments"
        className="
          mt-8 rounded-3xl
          border border-stone-400/30
          p-5 sm:p-7
        "
      >
        {/* SECTION HEADING */}

        <p
          className="
          text-xs font-bold uppercase
          tracking-widest text-[#b54719]
        "
        >
          Dayloop finance
        </p>

        <h2
          className="mt-2"
          style={{
            fontSize: "26px",
            fontWeight: 700,
            lineHeight: 1.3,
          }}
        >
          Payment overview
        </h2>

        {/* LIVE REVENUE */}

        {!p.live_reporting_available && (
          <div
            className="
            mt-6 rounded-2xl
            border border-stone-400/30
            p-5
          "
          >
            <strong>Live subscription revenue</strong>

            <p className="mt-3 text-sm opacity-75">
              Live payment reporting is not enabled. Test transactions are
              excluded from revenue.
            </p>
          </div>
        )}

        {/* TEST PAYMENT OVERVIEW */}

        <div
          className="
          mt-7 flex flex-wrap
          items-center justify-between gap-3
        "
        >
          <strong className="text-lg">Paystack test activity</strong>

          <span
            className="
            rounded-full bg-[#b54719]/10
            px-3 py-1 text-xs
            font-bold text-[#b54719]
          "
          >
            TEST MODE
          </span>
        </div>

        <p className="mt-2 text-sm opacity-75">
          Simulated transactions · No money collected
        </p>

        {/* AMOUNT CARDS */}

        <div
          className="
          mt-5 grid gap-4
          md:grid-cols-3
        "
        >
          {amounts.map((item) => (
            <div
              key={item.label}
              className="
              min-w-0 rounded-2xl
              border border-stone-400/30
              p-5
            "
            >
              <p className="text-sm opacity-75">{item.label}</p>

              <p
                className="
                mt-3 wrap-anywhere
                tabular-nums
              "
                style={{
                  fontSize: "24px",
                  fontWeight: 700,
                  lineHeight: 1.3,
                }}
              >
                {item.value}
              </p>
            </div>
          ))}
        </div>

        {/* TRANSACTION STATISTICS */}

        <dl
          className="
          mt-6 divide-y
          divide-stone-400/30
        "
        >
          {statistics.map((item) => (
            <div
              key={item.label}
              className="
              flex items-center
              justify-between gap-4 py-4
            "
            >
              <dt>{item.label}</dt>

              <dd className="font-bold tabular-nums">{item.value}</dd>
            </div>
          ))}
        </dl>

        {/* LATEST RECORDED PAYMENT */}

        {p.latest_payment && (
          <p
            className="
            mt-5 border-t border-stone-400/30
            pt-5 text-sm opacity-75
          "
          >
            Latest test payment · {date.format(new Date(p.latest_payment))}
            {" · Ghana time"}
          </p>
        )}
      </section>

      {/* PAYMENT TRENDS */}

      {trends.error ? (
        <p role="alert" className="mt-6">
          Couldn’t load payment trends.
        </p>
      ) : (
        trends.data && <AdminPaymentTrends trends={trends.data} />
      )}

      {/* PAYMENT ANALYTICS */}

      {analytics.error ? (
        <p role="alert" className="mt-6">
          Couldn’t load payment analytics.
        </p>
      ) : (
        analytics.data && <AdminPlanChart plans={analytics.data} />
      )}
    </>
  );
}

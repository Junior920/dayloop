import Link from "next/link";
import { client } from "@/lib/auth";

type Transaction = {
  business_name: string;
  reference: string;
  transaction_id: string | null;
  plan_code: string;
  billing_cycle: string;
  amount_pesewas: number;
  payment_status: string;
  created_at: string;
  paid_at: string | null;
  period_start: string | null;
  period_end: string | null;
  total_count: number;
};

// GHANA DATE FORMAT

const date = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Accra",
});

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

// TRANSACTION DIRECTORY

export default async function AdminTransactions({
  search = "",
  status = "all",
  cycle = "all",
  page = 1,
}: {
  search?: string;
  status?: string;
  cycle?: string;
  page?: number;
}) {
  const db = await client();

  const current =
    Number.isInteger(page) && page >= 1 && page <= 1000000 ? page : 1;

  const { data, error } = await db.rpc("admin_transactions", {
    p_search: search.trim().slice(0, 100),
    p_status: status,
    p_cycle: cycle,
    p_page: current,
  });

  if (error) {
    return (
      <p role="alert" className="mt-8">
        Couldn’t load transactions.
      </p>
    );
  }

  const transactions = (data ?? []) as Transaction[];

  const total = transactions[0]?.total_count ?? 0;

  const pages = Math.ceil(total / 20);

  function pageLink(number: number) {
    const params = new URLSearchParams({
      section: "finance",
      transaction: search,
      paymentStatus: status,
      cycle,
      transactionPage: String(number),
    });

    return `/admin?${params.toString()}#transactions`;
  }

  return (
    <section
      id="transactions"
      className="
        mt-8 scroll-mt-8 rounded-3xl
        border border-stone-400/30
        p-5 sm:p-7
      "
    >
      {/* DIRECTORY HEADING */}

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
        Transaction history
      </h2>

      <p className="mt-2 text-sm opacity-75">
        Paystack test transactions · Ghana time
      </p>

      {/* SEARCH AND FILTERS */}

      <form
        action="/admin?section=finance#transactions"
        method="get"
        className="
          mt-6 grid gap-3
          sm:grid-cols-2
        "
      >
        <input type="hidden" name="section" value="finance" />
        <input
          name="transaction"
          defaultValue={search}
          maxLength={100}
          aria-label="Search transactions"
          placeholder="Business, reference or Paystack ID"
          className="
            min-w-0 rounded-xl
            border border-stone-400
            p-3 sm:col-span-2
          "
        />

        <select
          name="paymentStatus"
          defaultValue={status}
          aria-label="Payment status"
          className="
            rounded-xl border
            border-stone-400 p-3
          "
        >
          <option value="all">All statuses</option>

          <option value="recorded">Recorded</option>

          <option value="unrecorded">Unrecorded</option>
        </select>

        <select
          name="cycle"
          defaultValue={cycle}
          aria-label="Billing cycle"
          className="
            rounded-xl border
            border-stone-400 p-3
          "
        >
          <option value="all">All billing cycles</option>

          <option value="monthly">Monthly</option>

          <option value="annual">Annual</option>
        </select>

        <div className="flex items-center gap-5 sm:col-span-2">
          <button type="submit" className="btn accent">
            Search
          </button>

          <Link href="/admin?section=finance#transactions" className="underline">
            Clear
          </Link>
        </div>
      </form>

      {/* RESULT COUNT */}

      <p className="mt-6 text-sm opacity-75">
        {total} {total === 1 ? "transaction" : "transactions"}
      </p>

      {!transactions.length && (
        <p className="mt-5">No matching transactions found.</p>
      )}

      {/* TRANSACTION RECORDS */}

      <div className="divide-y divide-stone-400/30">
        {transactions.map((item) => (
          <article key={item.reference} className="py-6">
            <div
              className="
                flex flex-wrap items-start
                justify-between gap-3
              "
            >
              <div>
                <strong className="wrap-anywhere text-lg">
                  {item.business_name}
                </strong>

                <p className="mt-1 capitalize">
                  {item.plan_code} · {item.billing_cycle}
                </p>
              </div>

              <strong className="text-xl tabular-nums">
                {money(item.amount_pesewas)}
              </strong>
            </div>

            {/* PAYMENT STATUS */}

            <div className="mt-3">
              <span
                className={
                  item.payment_status === "recorded"
                    ? "rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800"
                    : "rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900"
                }
              >
                {item.payment_status === "recorded" ? "Recorded" : "Unrecorded"}
              </span>
            </div>

            <p className="mt-3 text-sm">
              Checkout · {date.format(new Date(item.created_at))}
            </p>

            {/* EXPAND TRANSACTION */}

            <details className="mt-4">
              <summary className="cursor-pointer font-semibold">
                Transaction details
              </summary>

              <div className="mt-4 space-y-3 text-sm">
                <p className="wrap-anywhere">Reference · {item.reference}</p>

                {item.transaction_id && (
                  <p className="wrap-anywhere">
                    Paystack ID · {item.transaction_id}
                  </p>
                )}

                {item.paid_at && (
                  <p>Payment date · {date.format(new Date(item.paid_at))}</p>
                )}

                {item.period_start && item.period_end && (
                  <p>
                    Test period · {date.format(new Date(item.period_start))}
                    {" – "}
                    {date.format(new Date(item.period_end))}
                  </p>
                )}

                {item.payment_status === "unrecorded" && (
                  <p className="opacity-75">
                    No verified payment has been recorded for this checkout.
                  </p>
                )}

                <p className="opacity-75">Test mode · No money collected</p>
              </div>
            </details>
          </article>
        ))}
      </div>

      {/* PAGINATION */}

      {(pages > 1 || current > 1) && (
        <nav
          aria-label="Transaction pages"
          className="
            mt-5 flex flex-wrap
            items-center justify-between
            gap-4 border-t
            border-stone-400/30 pt-5
          "
        >
          {current > 1 && (
            <Link href={pageLink(current - 1)} className="underline">
              ← Previous
            </Link>
          )}

          <span>
            Page {current}
            {pages > 0 && ` of ${pages}`}
          </span>

          {current < pages && (
            <Link href={pageLink(current + 1)} className="underline">
              Next →
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}

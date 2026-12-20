import { client } from "@/lib/auth";

const date = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Accra",
  dateStyle: "medium",
  timeStyle: "short",
});

export default async function TestSchedule({ shop }: { shop: string }) {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PAYSTACK_MODE !== "test"
  ) {
    return null;
  }

  const db = await client();

  const now = new Date().toISOString();

  const fields =
    "reference, plan_code, billing_cycle, period_start, period_end";

  const payments = () =>
    db.from("test_payments").select(fields).eq("business_id", shop);

  const [current, upcoming] = await Promise.all([
    payments()
      .lte("period_start", now)
      .gt("period_end", now)
      .order("period_end", { ascending: false })
      .limit(1),

    payments().gt("period_start", now).order("period_start").limit(10),
  ]);

  if (current.error || upcoming.error) {
    return <p role="alert">Couldn’t load the test schedule.</p>;
  }

  return (
    <section className="mt-6 border-t border-stone-400/30 pt-5">
      <h2 className="text-xl font-bold">Upcoming test periods</h2>

      <p className="text-sm">
        Next 10 · Ghana time · No change to your actual plan
      </p>

      {!upcoming.data.length && <p>No upcoming test periods.</p>}

      <ol className="divide-y divide-stone-400/30">
        {upcoming.data.map((p, i) => {
          const prev = i ? upcoming.data[i - 1] : current.data[0];

          const start = new Date(p.period_start);

          const label =
            !prev || Date.parse(prev.period_end) !== start.getTime()
              ? "Scheduled"
              : prev.plan_code !== p.plan_code
                ? "Plan change from " + prev.plan_code
                : prev.billing_cycle !== p.billing_cycle
                  ? "Billing cycle change"
                  : "Renewal";

          return (
            <li key={p.reference} className="py-4">
              <div className="text-sm">{label}</div>

              <strong className="capitalize">
                {p.plan_code} · {p.billing_cycle}
              </strong>

              <p className="text-sm">
                {date.format(start)}
                {" – "}
                {date.format(new Date(p.period_end))}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

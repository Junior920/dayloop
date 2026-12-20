import { client } from "@/lib/auth";

const date = (value: string) =>
  new Date(value).toLocaleString("en-GB", {
    timeZone: "Africa/Accra",
    dateStyle: "medium",
    timeStyle: "short",
  });

export default async function PaymentHistory({
  shop,
  name,
}: {
  shop: string;
  name: string;
}) {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PAYSTACK_MODE !== "test"
  ) {
    return null;
  }

  const db = await client();

  const { data, error } = await db
    .from("test_payments")
    .select(
      `
      reference,
      transaction_id,
      plan_code,
      billing_cycle,
      amount_pesewas,
      paid_at,
      period_start,
      period_end
      `,
    )
    .eq("business_id", shop)
    .order("paid_at", { ascending: false })
    .order("reference")
    .limit(20);

  return (
    <section className="mt-6 border-t border-stone-400/30 pt-5">
      <h2 className="text-xl font-bold">Test payment history</h2>

      <p className="text-sm">Latest 20 · Ghana time · No money collected</p>

      {error ? (
        <p role="alert">Couldn’t load test payments.</p>
      ) : !data.length ? (
        <p>No test payments yet.</p>
      ) : (
        data.map((p) => {
          const amount = "GH₵" + (p.amount_pesewas / 100).toFixed(2);

          const plan = p.plan_code + " · " + p.billing_cycle;

          const period = date(p.period_start) + " – " + date(p.period_end);

          const receipt = [
            "DAYLOOP | TEST RECEIPT",
            "No money collected. Subscription unchanged.",
            "Business: " + name.replace(/\s+/g, " "),
            "Plan: " + plan,
            "Test amount: " + amount,
            "Payment date: " + date(p.paid_at),
            "Test period: " + period,
            "All dates in Ghana time",
            "Paystack transaction ID: " + p.transaction_id,
            "Reference: " + p.reference,
          ].join("\r\n");

          return (
            <article
              key={p.reference}
              className="
                border-b border-stone-400/30
                py-4 text-sm wrap-anywhere
              "
            >
              <h3
                className="
                  flex flex-wrap justify-between
                  gap-2 text-base font-bold capitalize
                "
              >
                {plan}

                <span>{amount}</span>
              </h3>

              <p>Recorded payment · {date(p.paid_at)}</p>

              <p>Test period · {period}</p>

              <p>Paystack ID · {p.transaction_id}</p>

              <p>Reference · {p.reference}</p>

              <a
                className="mt-2 inline-block underline"
                download={"Dayloop-test-" + p.reference + ".txt"}
                href={
                  "data:text/plain;charset=utf-8," + encodeURIComponent(receipt)
                }
              >
                Download test receipt
              </a>
            </article>
          );
        })
      )}
    </section>
  );
}

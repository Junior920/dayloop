import { client } from "@/lib/auth";

export default async function TestRecovery({ shop }: { shop: string }) {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PAYSTACK_MODE !== "test"
  ) {
    return null;
  }

  const db = await client();

  const { data, error } = await db
    .from("unrecorded_test_checkouts")
    .select(
      `
      reference,
      created_at,
      plan_code,
      billing_cycle,
      amount_pesewas
      `,
    )
    .eq("business_id", shop)
    .order("created_at", {
      ascending: false,
    })
    .limit(10);

  if (error) {
    return <p role="alert">Couldn’t load test checkouts.</p>;
  }

  return (
    <section className="mt-6 border-t border-stone-400/30 pt-5">
      <h3 className="text-lg font-bold">Test payment recovery</h3>

      {!data.length ? (
        <p>All test checkouts accounted for.</p>
      ) : (
        <>
          <p className="text-sm">
            These checkouts have no recorded payment. Some may have been
            cancelled. Check a payment without paying again.
          </p>

          {data.map((p) => (
            <div key={p.reference} className="my-4 text-sm wrap-anywhere">
              <strong className="capitalize">
                {p.plan_code} · {p.billing_cycle} · GH₵
                {(p.amount_pesewas / 100).toFixed(2)}
              </strong>

              <p>
                {new Date(p.created_at).toLocaleString("en-GB", {
                  timeZone: "Africa/Accra",
                  dateStyle: "medium",
                  timeStyle: "short",
                })}{" "}
                Ghana time
              </p>

              <p>Reference · {p.reference}</p>

              <a
                className="inline-block py-2 underline"
                href={
                  "/dashboard?" +
                  new URLSearchParams({
                    shop,
                    view: "subscription",
                    checkout: "returned",
                    reference: p.reference,
                  }).toString()
                }
              >
                Check payment status
              </a>
            </div>
          ))}
        </>
      )}
    </section>
  );
}

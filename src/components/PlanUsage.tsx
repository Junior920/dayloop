import { client } from "@/lib/auth";

type Props = {
  shop: string;
  status: string;
  plan?: {
    max_branches: number | null;
    max_workers: number | null;
  };
};

export default async function PlanUsage({ shop, status, plan }: Props) {
  const db = await client();

  // LOAD CURRENT BUSINESS USAGE

  const [branches, workers] = await Promise.all([
    db
      .from("branches")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("business_id", shop),

    db
      .from("workers")
      .select("id, branches!inner(business_id)", {
        count: "exact",
        head: true,
      })
      .eq("branches.business_id", shop)
      .eq("active", true),
  ]);

  if (
    branches.error ||
    workers.error ||
    branches.count === null ||
    workers.count === null
  ) {
    return <p role="alert">Couldn’t load plan usage. Please refresh.</p>;
  }

  // SUBSCRIPTION STATUS

  const setup = status === "unassigned";

  const enabled = ["trialing", "active", "grace", "complimentary"].includes(
    status,
  );

  // USAGE INFORMATION

  const rows = [
    {
      label: "Branches",
      used: branches.count,
      limit: setup ? 1 : plan?.max_branches,
      allowed: setup || enabled,
    },
    {
      label: "Active workers",
      used: workers.count,
      limit: plan?.max_workers,
      allowed: enabled,
    },
  ];

  return (
    <section className="my-6 border-t border-stone-400/30 pt-5">
      <h3 className="text-lg font-bold">Plan usage</h3>

      <p className="text-sm">
        Across all branches. Paused workers are excluded.
      </p>

      {rows.map(({ label, used, limit, allowed }) => (
        <div key={label} className="mt-4">
          {/* USAGE LABEL */}

          <div
            className="
              flex flex-wrap
              justify-between gap-2
              font-semibold
            "
          >
            <span>{label}</span>

            <span className="tabular-nums">
              {used}
              {limit != null && " of " + limit}
            </span>
          </div>

          {/* PROGRESS BAR */}

          {limit != null && (
            <div
              className="
                my-2 h-2
                overflow-hidden rounded-full
                bg-stone-400/25
              "
              aria-hidden="true"
            >
              <div
                className="
                  h-full rounded-full
                  bg-[#c34e1d]
                "
                style={{
                  width: Math.min(100, (used / limit) * 100) + "%",
                }}
              />
            </div>
          )}

          {/* REMAINING CAPACITY */}

          <p className="text-sm">
            {!allowed
              ? "A trial or active subscription is required to add more."
              : limit == null
                ? "Limit unavailable. Check your plan."
                : used > limit
                  ? used - limit + " over the limit"
                  : used === limit
                    ? "Limit reached"
                    : limit - used + " remaining"}
          </p>
        </div>
      ))}
    </section>
  );
}

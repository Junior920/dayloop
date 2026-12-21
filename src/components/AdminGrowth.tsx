import { client } from "@/lib/auth";

type GrowthData = {
  total: number;
  started: number;
  trialing: number;

  trend: {
    label: string;
    registrations: number;
    trials: number;
  }[];

  plans: {
    plan: string;
    businesses: number;
  }[];
};

export default async function AdminGrowth() {
  const db = await client();

  const { data, error } = await db.rpc("admin_business_growth");

  if (error || !data) {
    return (
      <p role="alert" className="mt-8">
        Couldn’t load business growth analytics.
      </p>
    );
  }

  const growth = data as GrowthData;

  const adoption = growth.total > 0 ? (growth.started / growth.total) * 100 : 0;

  const maximum = Math.max(
    1,
    ...growth.trend.flatMap((item) => [item.registrations, item.trials]),
  );

  const planTotal = growth.plans.reduce(
    (sum, item) => sum + item.businesses,
    0,
  );

  const cards = [
    {
      label: "Registered businesses",
      value: growth.total,
    },
    {
      label: "Trials started",
      value: growth.started,
    },
    {
      label: "Currently trialing",
      value: growth.trialing,
    },
    {
      label: "Trial adoption",
      value: growth.total > 0 ? adoption.toFixed(1) + "%" : "—",
    },
  ];

  return (
    <section
      id="growth"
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
        Dayloop analytics
      </p>

      <h2
        className="mt-2"
        style={{
          fontSize: "26px",
          fontWeight: 700,
          lineHeight: 1.3,
        }}
      >
        Business growth
      </h2>

      <p className="mt-2 text-sm opacity-75">
        Business registrations and subscription activity
      </p>

      {/* SUMMARY CARDS */}

      <div
        className="
          mt-6 grid grid-cols-2
          gap-4 lg:grid-cols-4
        "
      >
        {cards.map((card) => (
          <div
            key={card.label}
            className="
              min-w-0 rounded-2xl
              border border-stone-400/30
              p-4
            "
          >
            <p className="text-sm opacity-75">{card.label}</p>

            <p
              className="mt-3 tabular-nums"
              style={{
                fontSize: "26px",
                fontWeight: 700,
                lineHeight: 1.2,
              }}
            >
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* REGISTRATION TREND */}

      <div className="mt-8">
        <strong className="text-lg">Registration trends</strong>

        <p className="mt-2 text-sm opacity-75">Last six months · Ghana time</p>

        {/* CHART LEGEND */}

        <div
          className="
            mt-5 flex flex-wrap
            items-center gap-5 text-sm
          "
        >
          <div className="flex items-center gap-2">
            <span
              className="
                h-3 w-3 rounded-full
                bg-[#b54719]
              "
            />
            Businesses
          </div>

          <div className="flex items-center gap-2">
            <span
              className="
                h-3 w-3 rounded-full
                bg-[#28766a]
              "
            />
            Trials started
          </div>
        </div>

        {/* COMPARISON CHART */}

        <div className="mt-7 space-y-6">
          {growth.trend.map((item) => (
            <div key={item.label}>
              <p className="mb-2 text-sm font-semibold">{item.label}</p>

              <div className="flex items-center gap-3">
                <div
                  className="
                    h-3 flex-1 overflow-hidden
                    rounded-full bg-stone-400/15
                  "
                >
                  <div
                    className="
                      h-full rounded-full
                      bg-[#b54719]
                    "
                    style={{
                      width: `${(item.registrations / maximum) * 100}%`,
                    }}
                  />
                </div>

                <span className="min-w-8 text-right text-sm">
                  <span className="sr-only">Businesses</span>
                  {item.registrations}
                </span>
              </div>

              <div className="mt-2 flex items-center gap-3">
                <div
                  className="
                    h-3 flex-1 overflow-hidden
                    rounded-full bg-stone-400/15
                  "
                >
                  <div
                    className="
                      h-full rounded-full
                      bg-[#28766a]
                    "
                    style={{
                      width: `${(item.trials / maximum) * 100}%`,
                    }}
                  />
                </div>

                <span className="min-w-8 text-right text-sm">
                  <span className="sr-only">Trials started</span>
                  {item.trials}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* PLAN DISTRIBUTION */}

      <div
        className="
          mt-8 border-t
          border-stone-400/30 pt-6
        "
      >
        <strong className="text-lg">Subscription distribution</strong>

        <p className="mt-2 text-sm opacity-75">
          Includes trials, paid subscriptions, grace periods and complimentary
          access.
        </p>

        {!growth.plans.length && (
          <p className="mt-5">No businesses currently have plan access.</p>
        )}

        <div className="mt-5 space-y-5">
          {growth.plans.map((item) => {
            const percentage =
              planTotal > 0 ? (item.businesses / planTotal) * 100 : 0;

            return (
              <div key={item.plan}>
                <div
                  className="
                    flex flex-wrap
                    justify-between gap-2
                  "
                >
                  <strong className="capitalize">{item.plan}</strong>

                  <span>
                    {item.businesses}{" "}
                    {item.businesses === 1 ? "business" : "businesses"}
                  </span>
                </div>

                <div
                  className="
                    mt-3 h-3 overflow-hidden
                    rounded-full bg-stone-400/15
                  "
                >
                  <div
                    className="
                      h-full rounded-full
                      bg-[#b54719]
                    "
                    style={{
                      width: `${percentage}%`,
                    }}
                  />
                </div>

                <p className="mt-2 text-sm opacity-75">
                  {percentage.toFixed(1)}%
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* CONVERSION REPORTING */}

      <div
        className="
          mt-8 rounded-2xl
          border border-stone-400/30 p-5
        "
      >
        <strong>Trial-to-paid conversion</strong>

        <p className="mt-2 text-sm opacity-75">
          Conversion reporting will become available when live subscription
          payments are enabled.
        </p>
      </div>
    </section>
  );
}

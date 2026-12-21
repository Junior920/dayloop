import { client } from "@/lib/auth";

type Activity = {
  total: number;
  verified: number;
  unverified: number;
  new30: number;
  recent7: number;
  recent30: number;
  older: number;
  never: number;
};

export default async function AdminAccountActivity() {
  const db = await client();

  const { data, error } = await db.rpc("admin_account_activity");

  if (error || !data) {
    return (
      <p role="alert" className="mt-6">
        Couldn’t load account activity.
      </p>
    );
  }

  const a = data as Activity;

  const verificationRate = a.total > 0 ? (a.verified / a.total) * 100 : 0;

  const signInRate = a.total > 0 ? (a.recent30 / a.total) * 100 : 0;

  const cards = [
    {
      label: "Total accounts",
      value: a.total,
    },
    {
      label: "New accounts · 30 days",
      value: a.new30,
    },
    {
      label: "Verified accounts",
      value: a.verified,
    },
    {
      label: "Unverified accounts",
      value: a.unverified,
    },
  ];

  const activity = [
    {
      label: "Signed in within 7 days",
      value: a.recent7,
    },
    {
      label: "Signed in within 30 days",
      value: a.recent30,
    },
    {
      label: "Last sign-in over 30 days ago",
      value: a.older,
    },
    {
      label: "Never signed in",
      value: a.never,
    },
  ];

  const rates = [
    {
      label: "Email verification rate",
      value: verificationRate,
      colour: "#28766a",
    },
    {
      label: "30-day sign-in rate",
      value: signInRate,
      colour: "#b54719",
    },
  ];

  return (
    <section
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
        Dayloop accounts
      </p>

      <h2
        className="mt-2"
        style={{
          fontSize: "26px",
          fontWeight: 700,
          lineHeight: 1.3,
        }}
      >
        Account activity
      </h2>

      <p className="mt-2 text-sm opacity-75">
        Registrations, verification and sign-in activity
      </p>

      {/* ACCOUNT STATISTICS */}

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
                fontSize: "28px",
                fontWeight: 700,
                lineHeight: 1.2,
              }}
            >
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* VERIFICATION AND SIGN-IN RATES */}

      <div className="mt-8 space-y-6">
        {rates.map((item) => (
          <div key={item.label}>
            <div
              className="
                flex items-center
                justify-between gap-3
              "
            >
              <strong>{item.label}</strong>

              <strong className="tabular-nums">
                {a.total > 0 ? `${item.value.toFixed(1)}%` : "—"}
              </strong>
            </div>

            <div
              className="
                mt-3 h-3 overflow-hidden
                rounded-full bg-stone-400/20
              "
              role="meter"
              aria-label={item.label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={item.value}
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${item.value}%`,
                  backgroundColor: item.colour,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* SIGN-IN BREAKDOWN */}

      <div
        className="
          mt-8 border-t
          border-stone-400/30 pt-6
        "
      >
        <strong className="text-lg">Sign-in breakdown</strong>

        <dl
          className="
            mt-4 divide-y
            divide-stone-400/30
          "
        >
          {activity.map((item) => (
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
      </div>

      <p className="mt-4 text-xs opacity-70">
        Based on each account’s most recent sign-in. Deleted accounts are
        excluded.
      </p>
    </section>
  );
}

import { redirect } from "next/navigation";
import { client, currentUser } from "@/lib/auth";
import { ThemeButton } from "@/components/Theme";

// APPOINTMENT ACTIONS

async function action(form: FormData) {
  "use server";

  const db = await client(true);

  const me = (await db.auth.getUser()).data.user;

  if (!me) {
    redirect("/sign-in");
  }

  const get = (key: string) => String(form.get(key) ?? "");

  const back = get("owner") ? "/bookings?owner=1&" : "/bookings?";

  // OPEN OR CLOSE BUSINESS BOOKINGS

  if (get("shop")) {
    const { error } = await db
      .from("businesses")
      .update({
        bookings_open: get("open") === "yes",
      })
      .eq("owner_id", me.id)
      .eq("id", get("shop"))
      .select("id")
      .single();

    redirect(back + "msg=" + (error ? "failed" : "updated"));
  }

  // CANCEL APPOINTMENT

  if (get("cancel")) {
    const { data } = await db.rpc("cancel_visit", {
      p_id: get("cancel"),
    });

    redirect(back + "msg=" + (data ? "cancelled" : "failed"));
  }

  // CONFIRM APPOINTMENT

  const { data, error } = await db.rpc("confirm_visit", {
    p_service: get("service"),

    p_worker: get("worker") === "any" ? null : get("worker"),

    p_start: get("start"),
    p_end: get("end"),
    p_price: Number(get("price")),
    p_request: get("request"),
  });

  if (error) {
    redirect("/bookings?msg=failed");
  }

  redirect(data ? "/bookings?ref=" + data : "/bookings?msg=unavailable");
}

// DATE AND CURRENCY FORMATTING

const date = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Accra",
  dateStyle: "medium",
  timeStyle: "short",
});

const money = (price: number) => "GH₵" + (price / 100).toFixed(2);

const card = "my-4 rounded-2xl bg-[var(--soft)] p-5 grid gap-3 wrap-anywhere";

// BOOKINGS PAGE

export default async function Bookings({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const now = new Date().getTime();

  const me = await currentUser();

  if (!me) {
    redirect("/sign-in");
  }

  const p = await searchParams;

  const db = await client();

  const owner = p.owner === "1";

  // LOAD OWNED BUSINESSES

  const { data: shops, error } = await db
    .from("businesses")
    .select("id,name,public_slug,bookings_open,branches(id)")
    .eq("owner_id", me.id);

  const ids =
    shops?.flatMap((shop) =>
      shop.branches.map((branch: { id: string }) => branch.id),
    ) ?? [];

  // LOAD APPOINTMENTS

  const query = db
    .from("appointments")
    .select("id,summary,starts_at,ends_at,price_pesewas,status")
    .order("starts_at", {
      ascending: false,
    });

  const visits = owner
    ? ids.length
      ? await query.in("branch_id", ids)
      : { data: [], error }
    : await query.eq("customer_id", me.id);

  // LOAD SELECTED SERVICE

  const offer = p.service
    ? (
        await db
          .from("open_services")
          .select("*")
          .eq("service_id", p.service)
          .maybeSingle()
      ).data
    : null;

  // LOAD ELIGIBLE WORKERS

  const team = offer
    ? (
        await db
          .from("service_team")
          .select("worker_id,name")
          .eq("service_id", p.service)
      ).data
    : null;

  const worker =
    p.worker === "any"
      ? "Any available worker"
      : team?.find((item) => item.worker_id === p.worker)?.name;

  const start = Date.parse(p.start);

  const end = Date.parse(p.end);

  const valid =
    offer &&
    worker &&
    team?.length &&
    start > now &&
    end - start === offer.minutes * 60000;

  return (
    <div id="home" className="discover">
      <main className="mx-auto max-w-3xl p-5">
        {/* NAVIGATION */}

        <div className="flex flex-wrap items-center gap-4">
          <a href="/discover">Discover</a>

          <a href="/bookings">My bookings</a>

          {!!shops?.length && (
            <a href="/bookings?owner=1">Business appointments</a>
          )}

          {owner && <a href="/dashboard">Dashboard</a>}

          <ThemeButton />
        </div>

        {/* APPOINTMENT REVIEW */}

        {p.service &&
          (valid ? (
            <section className={card}>
              <strong className="text-xl">Review appointment</strong>

              <div>
                {offer.business_name}
                {" · "}
                {offer.branch_name}
                {" · "}
                {offer.service_name}
                {" · "}
                {worker}
              </div>

              <div>
                {date.format(start)} Ghana time
                {" · "}
                {offer.minutes} min
                {" · "}
                {money(offer.price_pesewas)}
              </div>

              <form action={action}>
                {Object.entries({
                  service: p.service,
                  worker: p.worker,
                  start: p.start,
                  end: p.end,
                  price: offer.price_pesewas,
                  request: crypto.randomUUID(),
                }).map(([name, value]) => (
                  <input
                    key={name}
                    type="hidden"
                    name={name}
                    value={String(value)}
                  />
                ))}

                <button className="btn accent">Confirm appointment</button>
              </form>
            </section>
          ) : (
            <p>Bookings are closed or this selection is unavailable.</p>
          ))}

        {/* PAGE TITLE */}

        <h1 style={{ fontSize: 36 }}>
          {owner ? "Business appointments" : "My bookings"}
        </h1>

        {/* STATUS MESSAGES */}

        {p.msg === "unavailable" && (
          <p>
            Bookings are closed or the time or price changed. Please choose
            again.
          </p>
        )}

        {p.msg === "failed" && (
          <p role="alert">
            Change unconfirmed. Check your bookings before retrying.
          </p>
        )}

        {p.msg === "updated" && <p>Booking settings updated.</p>}

        {p.msg === "cancelled" && <p>Appointment cancelled.</p>}

        {/* BUSINESS BOOKING CONTROLS */}

        {owner &&
          shops?.map((shop) => (
            <form key={shop.id} className={card} action={action}>
              <strong>{shop.name}</strong>

              <input type="hidden" name="owner" value="1" />

              <input type="hidden" name="shop" value={shop.id} />

              <button
                className="btn accent"
                name="open"
                value={shop.bookings_open ? "no" : "yes"}
                disabled={!shop.public_slug && !shop.bookings_open}
              >
                {shop.bookings_open
                  ? "Close bookings"
                  : shop.public_slug
                    ? "Open bookings"
                    : "Publish your profile first"}
              </button>
            </form>
          ))}

        {/* APPOINTMENT HISTORY */}

        {visits.error ? (
          <p>Couldn’t load appointments.</p>
        ) : (
          !visits.data?.length && <p>No appointments yet.</p>
        )}

        {visits.data?.map((visit) => (
          <section key={visit.id} className={card}>
            <strong>
              {visit.id === p.ref && visit.status === "confirmed"
                ? "Appointment confirmed"
                : visit.status}
            </strong>

            <div>{visit.summary}</div>

            <div>
              {date.format(new Date(visit.starts_at))} Ghana time
              {" · "}
              {money(visit.price_pesewas)}
            </div>

            <div className="text-xs">Reference · {visit.id}</div>

            {/* CANCELLATION */}

            {visit.status === "confirmed" &&
              Date.parse(visit.starts_at) > now && (
                <details>
                  <summary>Cancel appointment</summary>

                  <form action={action}>
                    {owner && <input name="owner" type="hidden" value="1" />}

                    <button
                      className="btn outline"
                      name="cancel"
                      value={visit.id}
                    >
                      Yes, cancel this visit
                    </button>
                  </form>
                </details>
              )}
          </section>
        ))}
      </main>
    </div>
  );
}

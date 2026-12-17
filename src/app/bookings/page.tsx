import { redirect } from "next/navigation";
import { client, currentUser } from "@/lib/auth";
import { ThemeButton } from "@/components/Theme";

async function action(form: FormData) {
  "use server";
  const db = await client(true);
  const me = (await db.auth.getUser()).data.user;
  if (!me) redirect("/sign-in");
  const get = (key: string) => String(form.get(key) ?? "");
  const back = get("owner") ? "/bookings?owner=1&" : "/bookings?";
  if (get("shop")) {
    const { error } = await db
      .from("businesses")
      .update({ bookings_open: get("open") === "yes" })
      .eq("owner_id", me.id)
      .eq("id", get("shop"))
      .select("id")
      .single();
    redirect(back + "msg=" + (error ? "failed" : "updated"));
  }
  if (get("cancel")) {
    const { data } = await db.rpc("cancel_visit_at", {
      p_id: get("cancel"),
      p_expected: get("expected"),
    });
    redirect(back + "msg=" + (data ? "cancelled" : "failed"));
  }
  if (get("move") || get("finish")) {
    const moving = !!get("move");
    const { data, error } = moving
      ? await db.rpc("move_visit", {
          p_id: get("move"),
          p_expected: get("expected"),
          p_start: get("start"),
        })
      : await db.rpc("finish_visit", {
          p_id: get("finish"),
          p_expected: get("expected"),
          p_status: get("outcome"),
        });
    redirect(
      back +
        "msg=" +
        (error ? "failed" : !data ? "stale" : moving ? "moved" : "recorded"),
    );
  }
  const { data, error } = await db.rpc("book_visit", {
    p_name: get("name").trim(),
    p_phone: get("phone"),
    p_service: get("service"),
    p_worker: get("worker") === "any" ? null : get("worker"),
    p_start: get("start"),
    p_end: get("end"),
    p_price: Number(get("price")),
    p_request: get("request"),
  });
  if (error) redirect("/bookings?msg=failed");
  redirect(data ? "/bookings?ref=" + data : "/bookings?msg=unavailable");
}

const date = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Accra",
  dateStyle: "medium",
  timeStyle: "short",
});
const money = (p: number) => "GH₵" + (p / 100).toFixed(2);
const card = "my-4 rounded-2xl bg-[var(--soft)] p-5 grid gap-3 wrap-anywhere";

export default async function Bookings({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const now = new Date().getTime();
  const me = await currentUser();
  if (!me) redirect("/sign-in");
  const p = await searchParams;
  const db = await client();
  const owner = p.owner === "1";
  const { data: shops, error } = await db
    .from("businesses")
    .select("id,name,public_slug,bookings_open,branches(id)")
    .eq("owner_id", me.id);
  const ids =
    shops?.flatMap((s) => s.branches.map((b: { id: string }) => b.id)) ?? [];
  const query = db
    .from("appointments")
    .select(
      "id,summary,starts_at,ends_at,price_pesewas,status,customer_name,customer_phone",
    )
    .order("starts_at", { ascending: false });
  const visits = owner
    ? ids.length
      ? await query.in("branch_id", ids)
      : { data: [], error }
    : await query.eq("customer_id", me.id);

  const offer = p.service
    ? (
        await db
          .from("open_services")
          .select("*")
          .eq("service_id", p.service)
          .maybeSingle()
      ).data
    : null;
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
      : team?.find((w) => w.worker_id === p.worker)?.name;
  const start = Date.parse(p.start);
  const end = Date.parse(p.end);
  const valid =
    offer &&
    worker &&
    team?.length &&
    start > now &&
    end - start === offer.minutes * 60000;

  const moving =
    !owner &&
    visits.data?.find(
      (v) =>
        v.id === p.move &&
        v.status === "confirmed" &&
        Date.parse(v.starts_at) > now,
    );
  const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(p.day)
    ? p.day
    : moving
      ? isoDay(Date.parse(moving.starts_at))
      : isoDay(now);
  const slots = moving
    ? await db.rpc("move_slots", { p_id: moving.id, p_day: day })
    : null;
  const field =
    "mt-1 block w-full min-w-0 rounded-xl border border-stone-400 bg-transparent p-3";
  return (
    <div id="home" className="discover">
      <main className="mx-auto max-w-3xl p-5">
        <div className="flex flex-wrap items-center gap-4">
          <a href="/discover">Discover</a>
          <a href="/bookings">My bookings</a>
          {!!shops?.length && (
            <a href="/bookings?owner=1">Business appointments</a>
          )}
          {owner && <a href="/dashboard">Dashboard</a>}
          <ThemeButton />
        </div>
        {p.service &&
          (valid ? (
            <section className={card}>
              <strong className="text-xl">Review appointment</strong>
              <div>
                {offer.business_name} · {offer.branch_name} ·{" "}
                {offer.service_name} · {worker}
              </div>
              <div>
                {date.format(start)} Ghana time · {offer.minutes} min ·{" "}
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
                <div className="mb-4 grid gap-4 sm:grid-cols-2">
                  <label>
                    Full name
                    <input
                      className={field}
                      required
                      name="name"
                      autoComplete="name"
                      minLength={2}
                      maxLength={80}
                      pattern=".*\S.*\S.*"
                    />
                  </label>
                  <label>
                    Ghana phone number
                    <input
                      className={field}
                      required
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      maxLength={24}
                      placeholder="024 123 4567"
                      pattern="(0|[+]233) *[1-9]( *[0-9]){8}"
                      title="Use 024 123 4567 or +233 24 123 4567"
                    />
                  </label>
                </div>
                <p className="mb-4 text-sm">
                  The business owner can see these details to contact you about
                  this visit.
                </p>
                <button className="btn accent">Confirm appointment</button>
              </form>
            </section>
          ) : (
            <p>Bookings are closed or this selection is unavailable.</p>
          ))}
        <h1 style={{ fontSize: 36 }}>
          {owner ? "Business appointments" : "My bookings"}
        </h1>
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
        {p.msg === "moved" && <p role="status">Appointment rescheduled.</p>}
        {p.msg === "recorded" && <p role="status">Visit outcome saved.</p>}
        {p.msg === "stale" && (
          <p role="alert">
            Change declined. Check the latest appointment and availability
            below.
          </p>
        )}
        {p.msg === "updated" && <p>Booking settings updated.</p>}
        {p.msg === "cancelled" && <p>Appointment cancelled.</p>}
        {owner &&
          shops?.map((s) => (
            <form key={s.id} className={card} action={action}>
              <strong>{s.name}</strong>
              <input type="hidden" name="owner" value="1" />
              <input type="hidden" name="shop" value={s.id} />
              <button
                className="btn accent"
                name="open"
                value={s.bookings_open ? "no" : "yes"}
                disabled={!s.public_slug && !s.bookings_open}
              >
                {s.bookings_open
                  ? "Close bookings"
                  : s.public_slug
                    ? "Open bookings"
                    : "Publish your profile first"}
              </button>
            </form>
          ))}
        {visits.error ? (
          <p>Couldn’t load appointments.</p>
        ) : (
          !visits.data?.length && <p>No appointments yet.</p>
        )}
        {visits.data?.map((v) => (
          <section key={v.id} className={card}>
            <strong>
              {v.id === p.ref && v.status === "confirmed"
                ? "Appointment confirmed"
                : v.status === "no_show"
                  ? "No-show"
                  : v.status}
            </strong>
            <div>{v.summary}</div>
            {v.customer_name ? (
              <div>
                {v.customer_name} ·{" "}
                <a className="underline" href={"tel:" + v.customer_phone}>
                  {v.customer_phone}
                </a>
              </div>
            ) : (
              owner && <p>Contact details unavailable</p>
            )}
            <div>
              {date.format(new Date(v.starts_at))} Ghana time ·{" "}
              {money(v.price_pesewas)}
            </div>
            <div className="text-xs">Reference · {v.id}</div>
            {!owner &&
              v.status === "confirmed" &&
              Date.parse(v.starts_at) > now &&
              (moving && moving.id === v.id ? (
                <div
                  id="move"
                  className="grid min-w-0 gap-4 border-t border-stone-400/40 pt-4"
                >
                  <strong>Reschedule with the same worker</strong>
                  <p>
                    Your price stays the same. Your current time is held until
                    the change is confirmed.
                  </p>
                  <form
                    action="/bookings#move"
                    method="get"
                    className="grid min-w-0 gap-3"
                  >
                    <input type="hidden" name="move" value={v.id} />
                    <label className="min-w-0">
                      New date
                      <input
                        key={day}
                        type="date"
                        className={field}
                        name="day"
                        required
                        min={isoDay(now)}
                        max={isoDay(now + 30 * 86400000)}
                        defaultValue={day}
                      />
                    </label>
                    <button className="btn outline">Show times</button>
                  </form>
                  {slots?.error ? (
                    <p role="alert">Couldn’t load times.</p>
                  ) : !slots?.data?.length ? (
                    <p>
                      No alternative times on this date. Try another day or
                      contact the business.
                    </p>
                  ) : (
                    <form
                      action={action}
                      key={day}
                      className="grid min-w-0 gap-3"
                    >
                      <input type="hidden" name="move" value={v.id} />
                      <input
                        type="hidden"
                        name="expected"
                        value={v.starts_at}
                      />
                      <label className="min-w-0">
                        New time in Ghana
                        <select
                          name="start"
                          required
                          defaultValue=""
                          className={field}
                        >
                          <option value="" disabled>
                            Choose a time
                          </option>
                          {slots.data.map((slot: { starts_at: string }) => (
                            <option key={slot.starts_at} value={slot.starts_at}>
                              {date.format(new Date(slot.starts_at))}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button className="btn accent">Confirm new time</button>
                    </form>
                  )}
                  <a href="/bookings" className="underline">
                    Keep current time
                  </a>
                </div>
              ) : (
                <a
                  className="btn outline"
                  href={"/bookings?move=" + v.id + "#move"}
                >
                  Reschedule
                </a>
              ))}
            {owner &&
              v.status === "confirmed" &&
              Date.parse(v.ends_at) <= now && (
                <details>
                  <summary>Record visit outcome</summary>
                  <form action={action} className="mt-3 grid gap-3">
                    <input type="hidden" name="owner" value="1" />
                    <input type="hidden" name="finish" value={v.id} />
                    <input type="hidden" name="expected" value={v.starts_at} />
                    <label>
                      Outcome
                      <select
                        className={field}
                        name="outcome"
                        required
                        defaultValue=""
                      >
                        <option value="" disabled>
                          Choose an outcome
                        </option>
                        <option value="completed">Completed</option>
                        <option value="no_show">No-show</option>
                      </select>
                    </label>
                    <p className="text-sm">
                      Saving this outcome closes the visit.
                    </p>
                    <button className="btn accent">Save outcome</button>
                  </form>
                </details>
              )}
            {v.status === "confirmed" && Date.parse(v.starts_at) > now && (
              <details>
                <summary>Cancel appointment</summary>
                <form action={action}>
                  {owner && <input name="owner" type="hidden" value="1" />}
                  <input type="hidden" name="expected" value={v.starts_at} />
                  <button className="btn outline" name="cancel" value={v.id}>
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

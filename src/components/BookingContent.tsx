import { VisitSteps, editVisit } from "@/components/VisitSteps";
import HistoryGrid from "./HistoryGrid";
import { VisitPass, VisitSchedule, visitClock, visitDate, visitRange } from "./VisitPass";
import CancelVisit from "./CancelVisit";
import ConfirmAppointment from "./ConfirmAppointment";
import {
  Store,
  MapPin,
  Scissors,
  UserRound,
  Timer,
  Info,
} from "lucide-react";
import { formatPhone } from "@/lib/formatPhone";
import CustomerRecordCard from "@/components/CustomerRecordCard";
import { BookingBusiness } from "@/components/CustomerRecordDetails";
import SaveAppointment from "./SaveAppointment";
import "./customer-records.css";
import {
  CalendarDays,
  Clock3,
  CircleCheck,
  UserX,
  CalendarCheck,
} from "lucide-react";
import Link from "next/link";
import "./booking-v1.css";
import AppNavigation from "@/components/AppNavigation";
import TicketRefresh from "@/components/TicketRefresh";
import { redirect } from "next/navigation";
import { client, currentUser } from "@/lib/auth";
import "./operations-panel.css";
import CustomerHeader from "@/components/CustomerHeader";

async function removeAppointment(form: FormData) {
  "use server";

  const id = String(form.get("ticket") ?? "");

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    redirect("/bookings?msg=remove_failed");
  }

  const db = await client(true);
  const { data: { user } } = await db.auth.getUser();

  if (!user) redirect("/sign-in");

  const { data, error } = await db.rpc(
    "hide_customer_appointment",
    { p_id: id }
  );

  redirect(
    "/bookings?history=past&msg=" +
    (!error && data === true ? "removed" : "remove_failed")
  );
}

async function action(ownerShop: string | null, form: FormData) {
  "use server";
  const db = await client(true);
  const me = (await db.auth.getUser()).data.user;
  if (!me) redirect("/sign-in");
  const get = (key: string) => String(form.get(key) ?? "");
  const back = ownerShop
    ? "/dashboard?shop=" + encodeURIComponent(ownerShop) + "&view=bookings&"
    : "/bookings?";
  if (get("step")) {
    const { data, error } = await db.rpc("visit_step", {
      p_id: get("visit"),
      p_expected: get("expected"),
      p_step: get("step"),
    });

    redirect(back + "msg=" + (data && !error ? "visit" : "stale"));
  }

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

  if (error?.code === "DL003") {
    redirect("/bookings?msg=paused");
  }

  if (error) redirect("/bookings?msg=failed");
  redirect(data ? "/bookings?ref=" + data : "/bookings?msg=unavailable");
}

const money = (p: number) => "GH₵" + (p / 100).toFixed(2);

export default async function BookingContent({
  ownerShop = null,
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
  ownerShop?: string | null;
}) {
  const now = new Date().getTime();
  const me = await currentUser();
  if (!me) redirect("/sign-in");
  const p = await searchParams;
  const db = await client();
  const owner = ownerShop !== null;
  const submit = action.bind(null, ownerShop);
  let shopQuery = db
    .from("businesses")
    .select("id,name,public_slug,bookings_open,branches(id,name)")
    .eq("owner_id", me.id);

  if (ownerShop) {
    shopQuery = shopQuery.eq("id", ownerShop);
  }

  const { data: shops, error } = owner
    ? await shopQuery
    : { data: [], error: null };

  if (owner && (error || !shops?.length)) {
    return <p role="alert">Unable to access business appointments.</p>;
  }
  const ids =
    shops?.flatMap((s) => s.branches.map((b: { id: string }) => b.id)) ?? [];
  const query = db
    .from("appointments")
    .select(
      "id,branch_id,checked_in_at,serving_at,ticket_no,summary,starts_at,ends_at,price_pesewas,status,customer_name,customer_phone",
    )
    .order("starts_at", { ascending: false });
  const [visits, offerResult] = await Promise.all([
    owner
      ? ids.length
        ? query.in("branch_id", ids)
        : Promise.resolve({ data: [], error })
      : query.eq("customer_id", me.id).is("customer_hidden_at", null),

    !owner && p.service
      ? db
          .from("open_services")
          .select("*")
          .eq("service_id", p.service)
          .maybeSingle()
      : Promise.resolve(null),
  ]);

  const offer = offerResult?.data ?? null;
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

  const allRows = visits.data ?? [];
  const branches = shops?.flatMap((s) => s.branches) ?? [];
  const selectedBranch = branches.some((b) => b.id === p.branch)
    ? p.branch
    : "";
  const search = (p.q ?? "").trim().toLowerCase().slice(0, 100);

  const today = new Date(now).toISOString().slice(0, 10);
  const tomorrow = new Date(now + 86400000).toISOString().slice(0, 10);
  const requested = p.visitDay ?? "";
  const dayTime = Date.parse(requested + "T00:00:00Z");
  const visitDay = owner && /^\d{4}-\d{2}-\d{2}$/.test(requested) && Number.isFinite(dayTime)
    && new Date(dayTime).toISOString().slice(0, 10) === requested ? requested : "";

  const stats = [
    {
      label: "Today", icon: CalendarDays,
      value: allRows.filter(
        (v) => new Date(v.starts_at).toISOString().slice(0, 10) === today
      ).length,
    },
    {
      label: "Upcoming", icon: Clock3,
      value: allRows.filter(
        (v) => v.status === "confirmed" && Date.parse(v.starts_at) > now
      ).length,
    },
    {
      label: "Completed", icon: CircleCheck,
      value: allRows.filter((v) => v.status === "completed").length,
    },
    {
      label: "No-shows", icon: UserX,
      value: allRows.filter((v) => v.status === "no_show").length,
    },
  ];

  const rows = owner
    ? allRows.filter((v) => {
        const matchesBranch =
          !selectedBranch || v.branch_id === selectedBranch;

        const ticket = "B" + String(v.ticket_no).padStart(3, "0");

        const matchesSearch =
          !search ||
          [v.customer_name, v.summary, ticket]
            .some((value) =>
              String(value ?? "").toLowerCase().includes(search)
            );

        const starts = Date.parse(v.starts_at);
        const matchesDay = !visitDay || (Number.isFinite(starts) &&
          new Date(starts).toISOString().slice(0, 10) === visitDay);
        return matchesBranch && matchesSearch && matchesDay;
      })
    : allRows;

  const active = rows
    .filter(
      (v) =>
        v.status === "confirmed" &&
        (v.serving_at || Date.parse(v.ends_at) > now),
    )
    .reverse();

  const confirmedVisit =
    !owner && !p.service && p.ref
      ? active.find(
          (visit) =>
            visit.id === p.ref &&
            visit.status === "confirmed" &&
            Date.parse(visit.ends_at) > now &&
            !visit.checked_in_at &&
            !visit.serving_at
        )
      : undefined;

  const activeIds = new Set(active.map((v) => v.id));

  const past = rows.filter((v) => !activeIds.has(v.id));

  const history = p.history === "past" && !p.move && !p.ref
    ? "past"
    : "upcoming";

  const statusOptions = [
    { value: "all", label: "All appointments" },
    { value: "upcoming", label: "Upcoming & active" },
    { value: "pending", label: "Outcome pending" },
    { value: "completed", label: "Completed" },
    { value: "cancelled", label: "Cancelled" },
    { value: "no_show", label: "No-shows" },
  ];

  const selectedStatus = statusOptions.some(
    (option) => option.value === p.status
  ) ? p.status : "all";

  const ownerUrl = (status: string, day = visitDay) => {
    const params = new URLSearchParams({
      shop: ownerShop ?? "",
      view: "bookings",
      status,
    });

    if (p.q) params.set("q", p.q);
    if (selectedBranch) params.set("branch", selectedBranch);
    if (day) params.set("visitDay", day);

    return "/dashboard?" + params.toString();
  };

  const ownerRows = owner ? [...active, ...past] : [];
  function byStatus(status: string) {
    if (status === "all") return ownerRows;
    if (status === "upcoming") return active;
    if (status === "pending") return past.filter(v => v.status === "confirmed");
    return ownerRows.filter(v => v.status === status);
  }
  const visibleRows = owner
    ? byStatus(selectedStatus ?? "all")
    : history === "past" ? past : active;

  const moving =
    !owner &&
    visits.data?.find(
      (v) =>
        v.id === p.move &&
        !v.checked_in_at &&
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
    <div className={owner ? "dl-owner-bookings" : "discover dl-customer-page"} id={owner ? undefined : "home"}>
      {!owner && (
        <CustomerHeader
          name={[
            me.user_metadata.display_name,
            me.user_metadata.full_name,
            me.user_metadata.name,
          ].find(
            (value): value is string =>
              typeof value === "string" && value.trim().length > 0
          )}
          email={me.email}
        />
      )}

      <div className={owner ? "min-w-0" : "dl-booking-customer-content dl-customer-records"}>
        {!owner && p.service && (
          <>
            <Link className="v100Back" href={editVisit("appointment", p.trail, p.service, p.worker)}>
              ← Change visit details
            </Link>
            <VisitSteps step={2} review />
          </>
        )}
        {!owner && p.service &&
          (valid ? (
            
<section className="drReview">
  <div className="drHeading">
    <h2>Review your appointment</h2>
    <p>
      Confirm the time, price and contact details below.
    </p>
  </div>

  <div className="drLayout">
    <div className="drSummary">
      <div className="drBusiness">
        <span className="drBusinessIcon">
          <Store size={24} aria-hidden />
        </span>

        <div>
          <strong>{offer.business_name}</strong>

          <span>
            <MapPin size={15} aria-hidden />
            {offer.branch_name}
          </span>
        </div>
      </div>

      <dl className="drDetails">
        <div>
          <dt>
            <Scissors size={18} aria-hidden />
            Service
          </dt>
          <dd>{offer.service_name}</dd>
        </div>

        <div>
          <dt>
            <UserRound size={18} aria-hidden />
            Worker
          </dt>
          <dd>{worker}</dd>
        </div>

        <div>
          <dt>
            <CalendarDays size={18} aria-hidden />
            Date
          </dt>
          <dd>
            {new Date(start).toLocaleDateString("en-GB", {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "Africa/Accra",
            })}
          </dd>
        </div>

        <div>
          <dt>
            <Clock3 size={18} aria-hidden />
            Time
          </dt>
          <dd>
            {visitRange(start, end)}
          </dd>
        </div>

        <div>
          <dt>
            <Timer size={18} aria-hidden />
            Duration
          </dt>
          <dd>{offer.minutes} min</dd>
        </div>
      </dl>

      <div className="drPrice">
        <span>Service price</span>
        <strong>{money(offer.price_pesewas)}</strong>
      </div>


    </div>

    <form action={submit} className="drForm">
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
                <h2>Your details</h2>
     <p className="drMuted">
       Enter the details the business can use to contact you.
     </p>
     <div className="drFields">
                  <label>
                    Full name
                    <input
                      className={field}
                      required
                      name="name"
                      autoComplete="name"
     placeholder="Your full name"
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
                <p className="drPrivacy">
                  The business owner can see these details to contact you about
                  this visit.
                </p>
                <ConfirmAppointment />
              </form>
            
  </div>

  <div className="drNotice">
    <Info size={18} aria-hidden />
    <span>
      Your time is reserved once your appointment is confirmed.
    </span>
  </div>
</section>
          ) : (
            <p>Bookings are closed or this selection is unavailable.</p>
          ))}
        {confirmedVisit && <VisitSteps step={3} />}
        {confirmedVisit && (
    <section className="drSuccess" role="status">
      <div className="drSuccessIcon">
        <CircleCheck size={34} strokeWidth={2} aria-hidden />
      </div>

      <h2>Appointment confirmed</h2>

      <p>
        Your visit is booked. You can manage it from My bookings.
      </p>

      <VisitPass code={"B" + String(confirmedVisit.ticket_no).padStart(3, "0")}
        name={confirmedVisit.customer_name} appointment />
      <VisitSchedule date={visitDate(confirmedVisit.starts_at)}
        time={visitRange(confirmedVisit.starts_at, confirmedVisit.ends_at)} />
      <BookingBusiness startsAt={confirmedVisit.starts_at} summary={confirmedVisit.summary} />

      <a
        href={"#visit-" + confirmedVisit.id}
        className="drView"
      >
        View appointment
      </a>
    </section>
  )}

        {(owner || !p.service) && <>
        {owner ? (
          <h1 style={{ fontSize: 26 }}>Business appointments</h1>
        ) : (
          <div className="v25Title">
            <h1>My bookings</h1>
            {!p.service && !p.move && (
              <Link href="/discover?visit=appointment">New booking</Link>
            )}
          </div>
        )}
        {owner && (
          <>
            <p className="dl-booking-description">
              Totals cover all branches. Filters below apply to the appointment list.
            </p>

            {!visits.error && (
              <div className="dl-booking-stats">
                {stats.map((stat) => (
                  <div key={stat.label} className="dl-booking-stat">
                    <div className="dl-booking-stat-top">
  <span>{stat.label}</span>
  <stat.icon size={20} strokeWidth={1.8} />
</div>
                    <strong>{stat.value}</strong>
                  </div>
                ))}
              </div>
            )}

            <form
              action="/dashboard"
              method="get"
              key={JSON.stringify([visitDay, selectedBranch, p.q, selectedStatus])}
              className="dl-booking-filters op75BookingFilters"
            >
              <input type="hidden" name="shop" value={ownerShop ?? ""} />
              <input type="hidden" name="view" value="bookings" />
<input type="hidden" name="status" value={selectedStatus} />

              <label>
                Search appointments
                <input
                  name="q"
                  type="search"
                  defaultValue={p.q ?? ""}
                  maxLength={100}
                  placeholder="Customer or ticket number"
                />
              </label>

              <label>
                Branch
                <select name="branch" defaultValue={selectedBranch}>
                  <option value="">All branches</option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Appointment date (GMT)
                <input type="date" name="visitDay" defaultValue={visitDay} />
              </label>
              <button type="submit" className="btn accent">
                Apply filters
              </button>

              {(search || selectedBranch || visitDay || selectedStatus !== "all") && (
                <a
                  href={"/dashboard?shop=" + ownerShop + "&view=bookings"}
                  className="dl-booking-clear"
                >
                  Clear filters
                </a>
              )}
            </form>

            
          </>
        )}

        {!owner && (
          <>
            <p className="dl-booking-description">
              {history === "past" ? "Find a previous visit by business, service or date." : "Check your visit time or manage an appointment."}
            </p>

            <nav className="dl-booking-tabs" aria-label="Booking history">
              <Link
                href="/bookings"
                aria-current={history === "upcoming" ? "page" : undefined}
              >
                Upcoming & active
                <span>{active.length}</span>
              </Link>

              <Link
                href="/bookings?history=past"
                aria-current={history === "past" ? "page" : undefined}
              >
                Past bookings
                <span>{past.length}</span>
              </Link>
            </nav>
          </>
        )}

        {p.msg === "unavailable" && (
          <p>
            Bookings are closed or the time or price changed. Please choose
            again.
          </p>
        )}
        {p.msg === "paused" && (
          <p role="alert">
            This business is temporarily unable to accept new appointments.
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

        {!owner && p.msg === "removed" && (
          <p className="dl-ticket-success" role="status">
            Appointment removed from your history.
          </p>
        )}

        {!owner && p.msg === "remove_failed" && (
          <p role="alert">
            Unable to remove this appointment. Please try again.
          </p>
        )}
        {owner &&
          shops?.map((s) => (
            <form key={s.id} className="dl-booking-availability" action={submit}>
              <div>
  <strong>{s.name}</strong>
  <span className="dl-booking-availability-status"
        data-open={s.bookings_open}>
    {s.bookings_open ? "Accepting bookings" : "Bookings closed"}
  </span>
</div>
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
        {visits.error && (
    <p role="alert">Could not load appointments. Please refresh.</p>
  )}
        {p.msg === "visit" && <p role="status">Appointment updated.</p>}

        {owner && (
          <>
          <div className="op75Days" role="group" aria-label="Appointment dates">
            {[["", "All dates"], [today, "Today"], [tomorrow, "Tomorrow"]].map(([key, label]) => (
              <Link key={label} href={ownerUrl(selectedStatus ?? "all", key)} scroll={false}
                aria-current={visitDay === key ? "date" : undefined}>{label}</Link>
            ))}
          </div>
          <nav className="dl-booking-tabs dl-booking-owner-tabs"
               aria-label="Appointment status">
            {statusOptions.map((option) => (
              <Link
                key={option.value}
                href={ownerUrl(option.value)}
                aria-current={
                  selectedStatus === option.value ? "page" : undefined
                }
              >
                <span>{option.label}</span> <b>{byStatus(option.value).length}</b>
              </Link>
            ))}
          </nav>
          </>
        )}

        <div className="dl-booking-toolbar">
          <span>{visibleRows.length} {visibleRows.length === 1 ? "appointment" : "appointments"}</span>
          {!p.service && !p.move && <TicketRefresh automatic={owner || history !== "past"} />}
        </div>

        {!visits.error && visibleRows.length === 0 && (
          <div className="dl-booking-empty-state">
            <CalendarCheck size={32} strokeWidth={1.5} />
            <strong>
              {owner
                ? "No matching appointments"
                : history === "past"
                  ? "No past bookings"
                  : "No upcoming appointments"}
            </strong>
            <p>
              {owner
                ? "Appointments matching your filters will appear here."
                : history === "past"
                  ? "Your previous appointments will appear here."
                  : "Discover a business and book your next appointment."}
            </p>
          </div>
        )}

        {renderRecords()}
        </>}
      </div>
      {!owner && <AppNavigation />}
    </div>
  );

  function renderRecords() {
    const cards = visibleRows.map((v) => {
          const code = "B" + String(v.ticket_no).padStart(3, "0");
          const dayLabel = visitDate(v.starts_at);
          const slotLabel = visitRange(v.starts_at, v.ends_at);
          const mins = Math.ceil((Date.parse(v.starts_at) - now) / 60000);

          const live = v.status === "confirmed" && Date.parse(v.ends_at) > now;

          let label = v.status === "no_show" ? "No-show" : v.status.replace(/_/g, " ");

          if (live && v.id === p.ref) {
            label = "Appointment confirmed";
          }

          if (v.status === "confirmed" && v.checked_in_at) {
            label = "Checked in";
          }

          if (v.status === "confirmed" && v.serving_at) {
            label = "Serving";
          }

          if (!live && v.status === "confirmed" && !v.serving_at) {
            label = "Outcome pending";
          }

          const expiredUnattended =
            v.status === "confirmed" &&
            Date.parse(v.ends_at) <= now &&
            !v.checked_in_at &&
            !v.serving_at;

          const removable =
            ["completed", "cancelled", "no_show"].includes(v.status) ||
            expiredUnattended;

          if (!owner && removable) {

            return (
              <CustomerRecordCard
                key={v.id}
                id={v.id}
                kind="appointment"
                status={v.status}
                statusLabel={label}
                summary={v.summary}
                customerName={v.customer_name}
                customerPhone={v.customer_phone}
                startsAt={v.starts_at}
                date={dayLabel}
                time={slotLabel}
                ticket={code}
                price={money(v.price_pesewas)}
                action={removeAppointment}
              />
            );
          }

          return (
            <div id={"visit-" + v.id} key={v.id} className="dl-booking-record">
              

              

              
<section className="dtAppointment vpAppointment">
      <div className="dtTop">
        <strong
          className="dl-booking-status capitalize"
          data-status={v.status}
          data-outcome={!live && v.status === "confirmed" && !v.serving_at ? "pending" : undefined}
          data-serving={!!v.serving_at}
        >
          {label}
        </strong>

        {live && mins > 0 && !v.checked_in_at && !v.serving_at && (
          <span className="dtCountdown">
            <Clock3 size={15} aria-hidden />
            {mins >= 1440
              ? "In " + Math.floor(mins / 1440) + (Math.floor(mins / 1440) === 1 ? " day" : " days") +
                (Math.floor(mins % 1440 / 60) ? " " + Math.floor(mins % 1440 / 60) + " hr" : "")
              : mins >= 60 ? "In " + Math.floor(mins / 60) + " hr" + (mins % 60 ? " " + mins % 60 + " min" : "")
              : "In " + mins + " min"}
          </span>
        )}
      </div>
      <VisitPass code={code} name={v.customer_name} appointment />
      <VisitSchedule date={dayLabel} time={slotLabel} />
      <BookingBusiness startsAt={v.starts_at} summary={v.summary} />
      {v.customer_name && v.customer_phone && (
        <div className="vpLine">
          <span>Contact</span>
          <a href={"tel:" + v.customer_phone}>{formatPhone(v.customer_phone)}</a>
        </div>
      )}
      <div className="vpLine vpPrice"><span>Service price</span><strong>{money(v.price_pesewas)}</strong></div>
      {owner && !v.customer_name && <p>Contact details unavailable</p>}
      {!owner && v.status === "confirmed" && !v.checked_in_at && !v.serving_at &&
        Date.parse(v.starts_at) > now && p.move !== v.id && (
          <SaveAppointment id={v.id} start={v.starts_at} end={v.ends_at}
            code={code} summary={v.summary} />
        )}

{v.status === "confirmed" && (
                  <form action={submit}>
                    <input type="hidden" name="visit" value={v.id} />

                    <input type="hidden" name="expected" value={v.starts_at} />

                    {owner && <input type="hidden" name="owner" value="1" />}

                    {live && !v.checked_in_at && mins > 15 && (
                      <p className="text-sm">
                        Check-in opens at {visitClock(Date.parse(v.starts_at) - 15 * 60000)} GMT, 15 minutes before the visit.
                      </p>
                    )}

                    {live && !v.checked_in_at && mins <= 15 && (
                      <button name="step" value="arrive" className="btn accent">
                        {owner ? "Check in customer" : "I've arrived"}
                      </button>
                    )}

                    {owner &&
                      live &&
                      v.checked_in_at &&
                      !v.serving_at &&
                      mins <= 0 && (
                        <button
                          name="step"
                          value="start"
                          className="btn accent"
                        >
                          Start service
                        </button>
                      )}

                    {owner && v.serving_at && (
                      <button
                        name="step"
                        value="complete"
                        className="btn accent"
                      >
                        Complete service
                      </button>
                    )}
                  </form>
                )}

                {!owner &&
                  !v.checked_in_at &&
                  v.status === "confirmed" &&
                  Date.parse(v.starts_at) > now &&
                  (moving && moving.id === v.id ? (
                    <div
                      id="move"
                      className="grid min-w-0 gap-4 border-t border-stone-400/40 pt-4"
                    >
                      <strong>Choose a new time with the same worker</strong>
                      <p>
                        Your price stays the same. Your current time is held
                        until the change is confirmed.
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
                          action={submit}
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
                            New time (GMT)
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
                                <option
                                  key={slot.starts_at}
                                  value={slot.starts_at}
                                >
                                  {visitDate(slot.starts_at)} · {visitClock(slot.starts_at)} GMT
                                </option>
                              ))}
                            </select>
                          </label>
                          <button className="btn accent">
                            Confirm new time
                          </button>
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
                      Reschedule appointment
                    </a>
                  ))}
                {owner &&
                  !v.serving_at &&
                  v.status === "confirmed" &&
                  Date.parse(v.ends_at) <= now && (
                    <details className="v80Outcome">
                      <summary>Record visit outcome</summary>
                      <form action={submit} className="mt-3 grid gap-3">
                        <input type="hidden" name="owner" value="1" />
                        <input type="hidden" name="finish" value={v.id} />
                        <input
                          type="hidden"
                          name="expected"
                          value={v.starts_at}
                        />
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
                            {!v.checked_in_at && (
                              <option value="no_show">No-show</option>
                            )}
                          </select>
                        </label>
                        <p className="text-sm">
                          Check the outcome before saving. This closes the visit.
                        </p>
                        <button className="btn accent">Save outcome</button>
                      </form>
                    </details>
                  )}
                {!v.checked_in_at &&
                  v.status === "confirmed" &&
                  Date.parse(v.starts_at) > now && (
                    <CancelVisit id={v.id} code={code} name={v.customer_name}
                      expected={v.starts_at} when={dayLabel + " · " + slotLabel}
                      owner={owner} submitAction={submit} />
                  )}
              </section>
            </div>
          );
        });
    if (owner || history !== "past" || !cards.length) {
      return <div className="dlVisitGrid">{cards}</div>;
    }
    return (
      <HistoryGrid kind="bookings" entries={visibleRows.map(v => ({
        id: v.id,
        text: ["B" + String(v.ticket_no).padStart(3, "0"), v.customer_name, v.summary,
          v.starts_at.slice(0, 10)].join(" "),
        when: v.starts_at,
        month: new Date(v.starts_at).toISOString().slice(0, 7),
        status: v.status === "confirmed" ? "Outcome pending" :
          v.status.charAt(0).toUpperCase() + v.status.slice(1).replace(/_/g, " "),
      }))}>
        {cards}
      </HistoryGrid>
    );
  }
}

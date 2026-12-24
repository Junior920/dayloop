import CustomerRecordCard from "@/components/CustomerRecordCard";
import CustomerRecordDetails from "@/components/CustomerRecordDetails";
import "@/components/customer-records.css";
import RemoveTicket from "@/components/RemoveTicket";
import AppNavigation from "@/components/AppNavigation";
import CustomerHeader from "@/components/CustomerHeader";
import FamilyNames from "@/components/FamilyNames";
import TicketRefresh from "@/components/TicketRefresh";

import Link from "next/link";
import { redirect } from "next/navigation";

import { client, currentUser } from "@/lib/auth";

// CUSTOMER STATUS MESSAGES

const labels = {
  waiting: "Waiting for your turn",
  called: "It’s your turn! Please check in now.",
  serving: "Service in progress",
  completed: "Service completed. Thank you!",
  missed: "Your turn was missed.",
  cancelled: "Ticket cancelled.",
};

// TYPES

type Ticket = {
  customer_name: string;
  id: string;
  ticket_no: number;
  status: keyof typeof labels;
  summary: string;
  price_pesewas: number;
  ahead: number | null;
  eta: number | null;
  serving: number | null;
  elapsed: number | null;
  minutes: number;
  checked_at: string;
  ticket_day?: string;
};

type Params = {
  service?: string;
  worker?: string;
  failed?: string;
  view?: string;
  removed?: string;
};

type Offer = {
  summary: string;
  price_pesewas: number;
};

// SHARED FORMATTING

const field =
  "mt-1 w-full rounded-xl border border-stone-400 bg-transparent p-3";

const money = (n: number) => "GH₵" + (n / 100).toFixed(2);

const code = (n: number) => "A" + String(n).padStart(3, "0");

const active = (ticket: Ticket) =>
  ["waiting", "called", "serving"].includes(ticket.status);

// ESTIMATED WAITING TIME

function waitText(minutes: number | null) {
  if (minutes === null) {
    return "Unavailable";
  }

  if (minutes === 0) {
    return "Up next";
  }

  return "≈ " + minutes + " min";
}

// JOIN OR LEAVE A QUEUE

async function submit(form: FormData) {
  "use server";

  const db = await client(true);

  const get = (key: string) => String(form.get(key) ?? "");

  const leave = get("leave");

  const worker = get("worker");

  // CANCEL AN INDIVIDUAL TICKET

  if (leave) {
    const result = await db.rpc("leave_queue", {
      p_id: leave,
    });

    if (result.error || !result.data) {
      redirect("/queue?failed=1");
    }

    redirect("/queue");
  }

  // REGISTER ONE OR MORE CUSTOMERS

  const { data, error } = await db.rpc("join_family", {
    p_service: get("service"),

    p_worker: worker === "any" ? null : worker,

    p_price: Number(get("price")),

    p_names: form.getAll("name").map((value) => String(value).trim()),

    p_phone: get("phone"),
  });

  if (error?.code === "DL003") {
    redirect("/queue?failed=paused");
  }

  if (data === "duplicate") {
    redirect("/queue?failed=duplicate");
  }

  if (data === "invalid") {
    redirect("/queue?failed=invalid");
  }

  if (data === "closed") {
    redirect("/queue?failed=closed");
  }

  if (error || data !== "ok") {
    redirect("/queue?failed=1");
  }

  redirect("/queue");
}

// REMOVE A TERMINAL TICKET FROM CUSTOMER HISTORY

async function removeTicket(form: FormData) {
  "use server";

  const id = String(form.get("ticket") ?? "");

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    redirect("/queue?view=history&failed=remove");
  }

  const db = await client(true);
  const { data: { user } } = await db.auth.getUser();

  if (!user) redirect("/sign-in");

  const { data, error } = await db.rpc(
    "hide_customer_ticket",
    { p_id: id }
  );

  if (error || data !== true) {
    redirect("/queue?view=history&failed=remove");
  }

  redirect("/queue?view=history&removed=1");
}

// INDIVIDUAL DIGITAL TICKET

function TicketCard({
  ticket,
}: Readonly<{
  ticket: Ticket;
}>) {
  const t = ticket;

  const elapsed = t.elapsed ?? 0;

  const statusStyle =
    t.status === "called"
      ? "rounded-xl bg-[#B9165D] p-4 text-white"
      : "text-lg";

  return (
    <>
      {/* CUSTOMER NAME AND TICKET NUMBER */}

      <div
        className="
          border-y border-dashed
          border-stone-400
          py-5 text-center
        "
      >
        <div className="text-lg font-bold">{t.customer_name}</div>

        <div
          className="
            mt-2 text-6xl
            font-bold
            text-[var(--accent)]
          "
        >
          {code(t.ticket_no)}
        </div>
      </div>

      {/* CUSTOMER STATUS */}

      <output className={"text-center font-bold " + statusStyle}>
        {labels[t.status]}
      </output>

      {/* SERVICE DETAILS */}

      <CustomerRecordDetails summary={t.summary} />

      <div className="dl-record-price">
        <span>Service price</span>
        <strong>{money(t.price_pesewas)}</strong>
      </div>

      {active(t) && <p className="text-sm">Updates every 15 seconds</p>}

      {/* WAITING CUSTOMER */}

      {t.status === "waiting" && (
        <>
          <div
            className="
              grid grid-cols-2
              gap-3 border-y
              border-stone-400/40
              py-4
            "
          >
            <div>
              People ahead
              <div className="text-2xl font-bold">{t.ahead}</div>
            </div>

            <div>
              Estimated wait
              <div className="text-xl font-bold">{waitText(t.eta)}</div>
            </div>
          </div>

          <p>
            Now serving · {t.serving ? code(t.serving) : "No active service"}
          </p>

          <p className="text-sm">
            For your chosen worker only. Timing may change.
          </p>
        </>
      )}

      {/* SERVICE IN PROGRESS */}

      {t.status === "serving" && (
        <div>
          <p>
            {elapsed} min elapsed
            {" · "}
            {t.minutes} min scheduled
          </p>

          <progress
            aria-label="Scheduled time elapsed"
            className="
              mt-2 w-full
              accent-[#B9165D]
            "
            value={Math.min(elapsed, t.minutes)}
            max={t.minutes}
          />

          <p className="text-sm">
            The business will confirm when your service is complete.
          </p>
        </div>
      )}

      {/* INDIVIDUAL CANCELLATION */}

      {t.status === "waiting" && (
        <details>
          <summary>Leave queue · {t.customer_name}</summary>

          <form action={submit}>
            <button className="btn outline mt-3" name="leave" value={t.id}>
              Yes, leave queue
            </button>
          </form>
        </details>
      )}
    </>
  );
}

// FAMILY REGISTRATION FORM

function JoinForm({
  offer,
  service,
  worker,
}: Readonly<{
  offer: Offer;
  service: string;
  worker: string;
}>) {
  let summary = offer.summary;

  if (worker === "any") {
    summary =
      summary.split(" · ").slice(0, -1).join(" · ") + " · Any available worker";
  }

  return (
    <form action={submit} className="grid gap-4">
      <p>{summary}</p>

      <p>
        {money(offer.price_pesewas)}
        {" · "}
        Waiting list only. No appointment time reserved.
      </p>

      <input type="hidden" name="service" value={service} />

      <input type="hidden" name="worker" value={worker} />

      <input type="hidden" name="price" value={offer.price_pesewas} />

      {/* MULTIPLE CUSTOMER NAMES */}

      <FamilyNames price={offer.price_pesewas} />

      {/* SHARED PHONE NUMBER */}

      <label>
        Contact phone number for everyone (Ghana)
        <input
          className={field}
          required
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={24}
          placeholder="024 123 4567"
          pattern="(0|[+]233) *[1-9]( *[0-9]){8}"
        />
      </label>

      <p className="text-sm">
        Everyone gets a separate ticket for the same worker and service. Use a
        different name for each person. The business can contact you on this
        number.
      </p>

      <button className="btn accent">Confirm tickets</button>
    </form>
  );
}

// ERROR COMPONENT

function LoadError() {
  return (
    <p role="alert">
      Couldn’t load the queue. <TicketRefresh />
    </p>
  );
}

// DISPLAY ALL OF TODAY'S TICKETS

function Today({
  tickets,
}: Readonly<{
  tickets: Ticket[];
}>) {
  return (
    <>
      <div
        className="
          flex flex-wrap
          justify-between gap-2
        "
      >
        <Link href="/discover" className="font-bold underline">
          Add another ticket
        </Link>

        {tickets.some(active) && <TicketRefresh />}
      </div>

      {!tickets.length && (
        <p>No active tickets today. Choose a service in Discover.</p>
      )}

      {tickets.map((ticket) => (
        <article
          id={"visit-" + ticket.id}
          key={ticket.id}
          className="
            grid gap-4
            rounded-2xl border
            border-stone-400/30 p-4
          "
        >
          <TicketCard ticket={ticket} />
        </article>
      ))}
    </>
  );
}

// CUSTOMER TICKET HISTORY

function TicketHistory({ tickets }: { tickets: Ticket[] }) {
  if (!tickets.length) {
    return (
      <div className="dl-ticket-empty">
        <strong>No past tickets</strong>
        <p>Completed, cancelled and missed tickets will appear here.</p>
      </div>
    );
  }

  return (
    <div className="dl-ticket-history">
      {tickets.map((ticket) => (
        <CustomerRecordCard
          key={ticket.id}
          id={ticket.id}
          kind="queue"
          status={ticket.status}
          summary={ticket.summary}
          customerName={ticket.customer_name}
          date={
            ticket.ticket_day
              ? new Date(ticket.ticket_day + "T12:00:00Z")
                  .toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    timeZone: "Africa/Accra",
                  })
              : ""
          }
          ticket={code(ticket.ticket_no)}
          price={money(ticket.price_pesewas)}
          action={removeTicket}
        />
      ))}
    </div>
  );
}

// CUSTOMER ERROR MESSAGES

const errors = new Map(
  Object.entries({
    remove: "Unable to remove this ticket. Refresh your history and try again.",
    paused: "This business is temporarily unable to accept new queue entries.",
    duplicate:
      "Repeated name or active ticket for that name. No new tickets added.",

    invalid: "Check the names and Ghana phone number.",

    closed: "Queue, worker or price changed. Please choose again.",
  }),
);

// RETRIEVE QUEUE INFORMATION

async function queueContent({ service, worker, view }: Readonly<Params>) {
  const db = await client();

  // RETRIEVE ALL FAMILY TICKETS

  if (!service) {
    if (view === "history") {
      const { data, error } = await db.rpc("customer_ticket_history");

      if (error) return <LoadError />;

      return <TicketHistory tickets={data ?? []} />;
    }

    const { data, error } = await db.rpc("family_progress");

    if (error) {
      return <LoadError />;
    }

    const tickets: Ticket[] = data ?? [];

    return <Today tickets={tickets.filter(active)} />;
  }

  if (!worker) {
    return <p>Choose a worker in Discover.</p>;
  }

  // CHECK QUEUE AVAILABILITY

  const query = db
    .from("queue_options")
    .select("summary,price_pesewas")
    .eq("service_id", service)
    .limit(1);

  if (worker !== "any") {
    query.eq("worker_id", worker);
  }

  const result = await query.maybeSingle();

  if (result.error) {
    return <LoadError />;
  }

  if (!result.data) {
    return <p>Queue closed or worker unavailable.</p>;
  }

  return <JoinForm offer={result.data} service={service} worker={worker} />;
}

// MAIN QUEUE PAGE

export default async function Queue({
  searchParams,
}: Readonly<{
  searchParams: Promise<Params>;
}>) {
  const user = await currentUser();

  if (!user) redirect("/sign-in");

  const params = await searchParams;

  const content = await queueContent(params);

  return (
    <div id="home" className="discover dl-customer-page">
      <CustomerHeader
        name={[
          user.user_metadata.display_name,
          user.user_metadata.full_name,
          user.user_metadata.name,
        ].find(
          (value): value is string =>
            typeof value === "string" && value.trim().length > 0
        )}
        email={user.email}
      />
      <main className="dl-customer-records dl-queue-content">
        {params.service && (
          <Link href="/discover" className="dl-return-link">
            Back to Explore
          </Link>
        )}

        <section className={params.service ? "dl-queue-join-panel" : "dl-queue-records-panel"}>
          <h1
            style={{
              fontSize: 26,
              letterSpacing: "-0.03em",
            }}
          >
            {params.service ? "Join queue" : "My tickets"}
          </h1>

          {!params.service && (
            <>
              <p className="dl-ticket-description">
                Track your turn and manage your ticket history.
              </p>

              <nav className="dl-ticket-tabs" aria-label="Ticket history">
                <Link
                  href="/queue"
                  aria-current={params.view !== "history" ? "page" : undefined}
                >
                  Active tickets
                </Link>

                <Link
                  href="/queue?view=history"
                  aria-current={params.view === "history" ? "page" : undefined}
                >
                  Past tickets
                </Link>
              </nav>
            </>
          )}

          {params.view === "history" && params.removed === "1" && (
            <p className="dl-ticket-success" role="status">
              Ticket removed from your history.
            </p>
          )}

          {params.failed && (
            <p role="alert">
              {errors.get(params.failed) ??
                "Change unconfirmed. Check your tickets before retrying."}
            </p>
          )}

          {content}
        </section>
      </main><AppNavigation />
    </div>
  );
}

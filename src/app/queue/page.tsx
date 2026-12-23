import AppNavigation from "@/components/AppNavigation";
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
};

type Params = {
  service?: string;
  worker?: string;
  failed?: string;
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

      <p>
        {t.summary} · {money(t.price_pesewas)}
      </p>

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
        <p>No tickets today. Choose a service in Discover.</p>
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

// CUSTOMER ERROR MESSAGES

const errors = new Map(
  Object.entries({
    paused: "This business is temporarily unable to accept new queue entries.",
    duplicate:
      "Repeated name or active ticket for that name. No new tickets added.",

    invalid: "Check the names and Ghana phone number.",

    closed: "Queue, worker or price changed. Please choose again.",
  }),
);

// RETRIEVE QUEUE INFORMATION

async function queueContent({ service, worker }: Readonly<Params>) {
  const db = await client();

  // RETRIEVE ALL FAMILY TICKETS

  if (!service) {
    const { data, error } = await db.rpc("family_progress");

    if (error) {
      return <LoadError />;
    }

    const tickets: Ticket[] = data ?? [];

    return <Today tickets={tickets} />;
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
  if (!(await currentUser())) {
    redirect("/sign-in");
  }

  const params = await searchParams;

  const content = await queueContent(params);

  return (
    <div id="home" className="discover dl-customer-page">
      <main className="mx-auto max-w-lg p-5">
        <a href="/account" className="dl-return-link">Back to account</a>
        <Link href="/discover">← Discover</Link>

        <section
          className="
            mt-6 grid gap-4
            rounded-3xl
            bg-[var(--soft)]
            p-6 wrap-anywhere
          "
        >
          <h1
            style={{
              fontSize: 26,
              letterSpacing: "-0.03em",
            }}
          >
            Live queue
          </h1>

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

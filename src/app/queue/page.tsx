import Link from "next/link";
import { redirect } from "next/navigation";

import TicketRefresh from "@/components/TicketRefresh";
import { client, currentUser } from "@/lib/auth";

// CUSTOMER STATUS MESSAGES

const labels = {
  waiting: "Waiting for your turn",
  called: "It’s your turn! Please check in now.",
  serving: "Service in progress",
  completed: "Service completed. Thank you!",
  missed: "Your turn was missed.",
  cancelled: "You left the queue.",
};

// TYPES

type Ticket = {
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

// SHARED STYLES AND FORMATTING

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

  // LEAVE AN EXISTING QUEUE

  if (leave) {
    const result = await db.rpc("leave_queue", {
      p_id: leave,
    });

    if (result.error || !result.data) {
      redirect("/queue?failed=1");
    }

    redirect("/queue");
  }

  // JOIN A NEW QUEUE

  const { data, error } = await db.rpc("join_queue", {
    p_service: get("service"),

    p_worker: worker === "any" ? null : worker,

    p_price: Number(get("price")),

    p_name: get("name").trim(),

    p_phone: get("phone"),
  });

  if (error || !data) {
    redirect("/queue?failed=1");
  }

  redirect("/queue");
}

// DIGITAL TICKET COMPONENT

function TicketCard({
  ticket,
}: Readonly<{
  ticket: Ticket;
}>) {
  const t = ticket;

  const elapsed = t.elapsed ?? 0;

  const time = new Date(t.checked_at).toLocaleTimeString("en-GB", {
    timeZone: "Africa/Accra",
  });

  const statusStyle =
    t.status === "called"
      ? "rounded-xl bg-[#a83d13] p-4 text-white"
      : "text-lg";

  return (
    <>
      {/* TICKET NUMBER */}

      <div
        className="
          border-y border-dashed
          border-stone-400
          py-5 text-center
        "
      >
        <div
          className="
            text-xs uppercase
            tracking-widest
          "
        >
          Your ticket
        </div>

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

      {/* LIVE STATUS */}

      <output className={"text-center font-bold " + statusStyle}>
        {labels[t.status]}
      </output>

      {/* SERVICE INFORMATION */}

      <p>
        {t.summary} · {money(t.price_pesewas)}
      </p>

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
              accent-[#a83d13]
            "
            value={Math.min(elapsed, t.minutes)}
            max={t.minutes}
          />

          <p className="text-sm">
            The business will confirm when your service is complete.
          </p>
        </div>
      )}

      {/* AUTOMATIC REFRESH */}

      {active(t) ? (
        <div
          className="
            flex flex-wrap
            justify-between
            gap-2 text-sm
          "
        >
          <span>Updated {time} · Every 15s</span>

          <TicketRefresh />
        </div>
      ) : (
        <Link className="btn accent" href="/discover">
          Find a service
        </Link>
      )}

      {/* LEAVE QUEUE */}

      {t.status === "waiting" && (
        <details>
          <summary>Leave queue</summary>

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

// CUSTOMER QUEUE REGISTRATION FORM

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

      {/* CUSTOMER NAME */}

      <label>
        Full name
        <input
          className={field}
          required
          name="name"
          minLength={2}
          maxLength={80}
          autoComplete="name"
        />
      </label>

      {/* CUSTOMER PHONE NUMBER */}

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
        />
      </label>

      <p className="text-sm">
        These details are for the business to contact you about this visit.
      </p>

      <button className="btn accent">Get my ticket</button>
    </form>
  );
}

// LOADING ERROR COMPONENT

function LoadError() {
  return (
    <p role="alert">
      Couldn’t load the queue. <TicketRefresh />
    </p>
  );
}

// RETRIEVE QUEUE INFORMATION

async function queueContent({ service, worker }: Readonly<Params>) {
  const db = await client();

  const { data, error } = await db.rpc("my_queue_progress");

  if (error) {
    return <LoadError />;
  }

  const ticket: Ticket | null = data;

  // PREVENT DUPLICATE ACTIVE TICKETS

  if (ticket && service && active(ticket)) {
    redirect("/queue");
  }

  // DISPLAY EXISTING TICKET

  if (ticket && !service) {
    return <TicketCard ticket={ticket} />;
  }

  // NO SERVICE SELECTED

  if (!service) {
    return (
      <p>No active ticket today. Choose a service and worker in Discover.</p>
    );
  }

  // NO WORKER SELECTED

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

  // DISPLAY REGISTRATION FORM

  return <JoinForm offer={result.data} service={service} worker={worker} />;
}

// MAIN CUSTOMER QUEUE PAGE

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
    <div id="home" className="discover">
      <main className="mx-auto max-w-lg p-5">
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
              Change unconfirmed. Check your ticket before trying again.
            </p>
          )}

          {content}
        </section>
      </main>
    </div>
  );
}

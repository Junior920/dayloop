import HistoryGrid from "@/components/HistoryGrid";
import LeaveQueue, { ConfirmTickets } from "@/components/LeaveQueue";
import "./queue-v1.css";
import {
  Ticket as TicketIcon,
  UsersRound,
  Clock3,
  BellRing,
  CircleCheck,
  UserRound,
  Radio,
  Timer,
  Info,
} from "lucide-react";
import CustomerRecordCard from "@/components/CustomerRecordCard";
import CustomerRecordDetails from "@/components/CustomerRecordDetails";
import "@/components/customer-records.css";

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


  return (
    <>
      <div className="dqHeader">
        <span className="dqBadge" data-state={t.status}>
          {t.status === "called" ? (
            <BellRing size={16} />
          ) : t.status === "serving" ? (
            <CircleCheck size={16} />
          ) : (
            <Clock3 size={16} />
          )}

          {t.status === "waiting"
            ? "Waiting"
            : t.status === "called"
              ? "Your turn"
              : t.status === "serving"
                ? "In service"
                : labels[t.status]}
        </span>

        <span className="dqRefresh">
          <Radio size={15} />
          {Number.isFinite(Date.parse(t.checked_at))
            ? "Updated " + new Date(t.checked_at).toLocaleTimeString("en-GB", {
                timeZone:"Africa/Accra", hour:"2-digit", minute:"2-digit", hourCycle:"h23",
              }) + " GMT"
            : "Live queue"}
        </span>
      </div>

      <div className="dqIdentity">
        <div>
          <span className="dqTicketLabel">
            <TicketIcon size={18} />
            Your ticket
          </span>

          <strong className="dqNumber">
            {code(t.ticket_no)}
          </strong>
        </div>

        <div className="dqCustomer">
          <UserRound size={18} />
          <strong>{t.customer_name}</strong>
        </div>
      </div>

      {t.status === "called" && (
        <div className="dqCalled" role="alert">
          <BellRing size={27} />

          <div>
            <strong>It is your turn!</strong>

            <p>
              Please check in with the business now.
            </p>
          </div>
        </div>
      )}

      {t.status === "waiting" && (
        <>
          <div className="dqMetrics">
            <div>
              <UsersRound size={20} />

              <span>People ahead</span>

              <strong>{t.ahead ?? "N/A"}</strong>
            </div>

            <div>
              <Clock3 size={20} />

              <span>Estimated wait</span>

              <strong>
                {waitText(t.eta)}
              </strong>
            </div>
          </div>

          <div className="dqServing">
            <span>
              {t.serving != null && <span className="dqDot" />}
              Now serving
            </span>

            <strong>
              {t.serving != null
                ? code(t.serving)
                : "No one yet"}
            </strong>
          </div>

          <p className="dqHint">
            Your wait may change as the queue moves.
          </p>
        </>
      )}

      {t.status === "serving" && (
        <div className="dqProgress">
          <div>
            <strong>
              <Timer size={19} />
              Service in progress
            </strong>

            <span>{elapsed} min elapsed</span>
          </div>

          {t.minutes > 0 && (
            <progress
              aria-label="Scheduled time elapsed"
              value={Math.min(
                Math.max(elapsed, 0),
                t.minutes
              )}
              max={t.minutes}
            />
          )}

          <p className="dqHint">
            Scheduled duration: {t.minutes} min.
            The business will confirm completion.
          </p>
        </div>
      )}

      <div className="dqBusiness">
        <CustomerRecordDetails summary={t.summary} />
      </div>

      <div className="dqPrice">
        <span>Service price</span>

        <strong>
          {money(t.price_pesewas)}
        </strong>
      </div>

            {/* INDIVIDUAL CANCELLATION */}

      {t.status === "waiting" && (
        <LeaveQueue
    id={t.id}
    name={t.customer_name}
    ticket={code(t.ticket_no)}
    action={submit}
  />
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
    
<form action={submit} className="dqJoin">
  <div className="dqJoinSummary">
    <CustomerRecordDetails summary={summary} />

    <div className="dqPrice">
      <span>Price per person</span>
      <strong>{money(offer.price_pesewas)}</strong>
    </div>
  </div>

  <div className="dqNotice">
    <Info size={19} />
    <span>
      You are joining a live queue.
      No appointment time will be reserved.
    </span>
  </div>

  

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

      <ConfirmTickets />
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
    <div className="dqDirectory">
      <div className="dqToolbar">
        <span>
          {tickets.length}{" "}
          {tickets.length === 1
            ? "active ticket"
            : "active tickets"}
        </span>

        <TicketRefresh automatic={tickets.some(active)} />
      </div>

      {!tickets.length ? (
        <div className="dqEmpty">
          <span className="dqEmptyIcon">
            <TicketIcon size={32} strokeWidth={1.7} />
          </span>

          <h2>No active tickets</h2>

          <p>
            Join a business queue and follow your
            position from here.
          </p>

          <Link className="dhShortcut" href="/queue?view=history" prefetch={false}>View past tickets</Link>
        </div>
      ) : (
        <>
          <div className="dqList">
            {tickets.map((ticket) => (
              <article
                id={"visit-" + ticket.id}
                key={ticket.id}
                className="dqCard"
                data-state={ticket.status}
              >
                <TicketCard ticket={ticket} />
              </article>
            ))}
          </div>


        </>
      )}
    </div>
  );
}

// CUSTOMER TICKET HISTORY

function TicketHistory({ tickets }: { tickets: Ticket[] }) {
  if (!tickets.length) {
    return (
      <div className="dl-ticket-empty">
        <strong>No past tickets on this account</strong>
        <p>Your completed, cancelled and missed queue tickets will appear here.</p>
        <TicketRefresh automatic={false} />
        <Link className="dhShortcut" href="/bookings?history=past">View past bookings</Link>
      </div>
    );
  }

  return (
    <div className="dqHistory">
      <div className="dqToolbar">
        <span>
          {tickets.length}{" "}
          {tickets.length === 1 ? "past ticket" : "past tickets"}
        </span>
        <TicketRefresh automatic={false} />
      </div>

      <HistoryGrid kind="tickets" entries={tickets.map(ticket => ({
        id: ticket.id,
        text: [code(ticket.ticket_no), ticket.customer_name, ticket.summary, ticket.ticket_day].join(" "),
        status: ticket.status.charAt(0).toUpperCase() + ticket.status.slice(1),
        when: ticket.ticket_day ?? "",
        month: ticket.ticket_day?.slice(0, 7) ?? "",
      }))}>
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
      </HistoryGrid>
    </div>
  );
}

// CUSTOMER ERROR MESSAGES

const errors = new Map(
  Object.entries({
    remove: "Unable to remove this ticket. Refresh your history and try again.",
    paused: "This business is temporarily unable to accept new queue entries.",
    duplicate:
      "A name was entered twice or already has an active ticket. Check your tickets before trying again.",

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
      try {
        const { data, error } = await db.rpc("customer_ticket_history");
        if (!error && Array.isArray(data)) return <TicketHistory tickets={data} />;
      } catch {
        // Show a retry action for connection failures too.
      }
      return (
        <div role="alert" className="dl-ticket-empty">
          <strong>Couldn’t load past tickets</strong>
          <p>Check your connection and try again.</p>
          <TicketRefresh automatic={false} />
        </div>
      );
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
          {params.service ? (
            <h1 style={{ fontSize: 26, letterSpacing: "-0.03em" }}>Join queue</h1>
          ) : (
            <div className="v25Title">
              <h1>My tickets</h1>
              <Link href="/discover">Join a queue</Link>
            </div>
          )}

          {!params.service && (
            <>
              <p className="dl-ticket-description">
                {params.view === "history" ? "Find a previous queue ticket by name, number or date." : "Follow your place in line for each visit."}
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
                  prefetch={false}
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

import { revalidatePath } from "next/cache";
import { client } from "@/lib/auth";
import TicketRefresh from "./TicketRefresh";
import WorkButtons from "./WorkButtons";

// CUSTOMER VISIT INFORMATION

type Visit = {
  kind: "A" | "B";
  num: number;
  customer: string | null;
  service: string;
  state: string;
  slot: string | null;
};

// WORKER INFORMATION

type Shift = {
  worker: string;
  shop: string;
  location: string;
  person: string;
  title: string;
  hours: string | null;
  pause: string | null;
  mode: string;
  visits: Visit[];
  completed: number;
  day: string;
  clock: string;
  capacity: number;
  batch: boolean;
  parallel: boolean;
  timers: boolean;
  remaining: Record<string, number>;
};

// WORKER SERVER ACTIONS

async function change(
  worker: string,
  day: string,
  v: Visit | null,
  _previous: string,
  form: FormData,
) {
  "use server";

  const db = await client(true);

  const [step, count] = String(form.get("step")).split(":");

  if (step === "finishNext" && v?.kind === "A") {
    const { data, error } = await db.rpc("complete_and_call", {
      p_worker: worker,
      p_day: day,
      p_num: v.num,
      p_next: Number(count),
    });

    revalidatePath("/account");

    if (error) {
      return "Update unconfirmed. Refresh before retrying.";
    }

    if (data === "called" || data === "finished") {
      return "";
    }

    return "The ticket changed. Refresh and check again.";
  }

  const args = {
    p_worker: worker,
    p_day: day,
    p_num: v?.num ?? 0,
    p_action: step,
  };

  const result = ["call", "process", "extend", "resume"].includes(step)
    ? await db.rpc("queue_work", {
        ...args,

        p_value: Number(count ?? form.get("minutes") ?? 0),
      })
    : await db.rpc("worker_action", {
        ...args,

        p_kind: v?.kind ?? "shift",

        p_slot: v?.slot ?? null,
      });

  revalidatePath("/account");

  if (result.error) {
    return "Update unconfirmed. Check the current ticket.";
  }

  const messages: Record<string, string> = {
    ok: "",

    limit: "Check your customer limit.",

    busy: "Check active services and available capacity.",

    off: "Check your shift or break.",

    conflict: "This would overlap an appointment.",

    order: "Another ticket is ahead.",
  };

  return messages[result.data] ?? "The queue changed. Check it again.";
}

// PERSONAL WORKER BOARD

function Board({ s }: { s: Shift }) {
  const queue = s.visits.filter((v) => v.kind === "A");

  const waiting = queue.filter((v) => v.state === "waiting");

  const active = queue.length - waiting.length;

  // CHECK HANDS-ON SERVICES

  const hands = queue.some(
    (v) => v.state === "serving" && s.remaining[v.num] == null,
  );

  // CHECK ACTIVE APPOINTMENTS

  const booked = s.visits.some((v) => v.kind === "B" && v.state === "serving");

  // CALCULATE AVAILABLE CAPACITY

  const room = Math.min(s.capacity - active, waiting.length);

  const alreadyCalled = queue.some((v) => v.state === "called");

  const calls = s.batch ? room : Math.min(room, Number(!alreadyCalled));

  const save = (v: Visit | null) => change.bind(null, s.worker, s.day, v);

  // DETERMINE AVAILABLE CUSTOMER ACTIONS

  function actions(v: Visit): string[][] {
    // SCHEDULED APPOINTMENTS

    if (v.kind === "B") {
      if (v.state === "serving") {
        return [["complete", "Complete appointment"]];
      }

      if (
        v.state === "checked in" &&
        v.slot &&
        s.clock >= v.slot &&
        !active &&
        !booked
      ) {
        return [["start", "Start appointment"]];
      }

      return [];
    }

    // CHECK WORKER AVAILABILITY

    const free = !booked && (s.parallel || !hands);

    // CALLED CUSTOMERS

    if (v.state === "called") {
      const options = [["missed", "Mark missed"]];

      if (free) {
        options.unshift(["serving", "Start service"]);
      }

      return options;
    }

    if (v.state !== "serving") {
      return [];
    }

    // PROCESSING CUSTOMERS

    if (s.remaining[v.num] != null) {
      const options = [["extend", "Extend timer"]];

      if (free) {
        options.unshift(["resume", "Resume service"]);
      }

      return options;
    }

    // ACTIVE CUSTOMER SERVICE

    const options = [["completed", "Complete service"]];

    const ready = queue.some(
      (ticket) => ticket.state === "serving" && s.remaining[ticket.num] === 0,
    );

    if (
      waiting.length > 0 &&
      !alreadyCalled &&
      !ready &&
      !booked &&
      s.mode === "Auto"
    ) {
      options.push(["finishNext:" + waiting[0].num, "Complete & call next"]);
    }

    return options;
  }

  return (
    <section className="my-6 grid gap-4">
      {/* WORKER PROFILE */}

      <header>
        <p>
          {s.shop} · {s.location}
        </p>

        <h2>{s.person}</h2>

        <p>
          {s.title} · {s.hours ?? "No shift today"}
        </p>

        {s.pause && <p>Break {s.pause}</p>}

        <p>
          {s.mode}
          {" · "}
          {active}/{s.capacity} active queue tickets
          {" · "}
          {s.completed} completed
        </p>
      </header>

      {/* TAKE A BREAK */}

      {!active && !booked && s.mode === "Auto" && (
        <WorkButtons
          save={save(null)}
          buttons={[["On break", "Take a break"]]}
        />
      )}

      {/* RESUME WORK */}

      {s.mode === "On break" && (
        <WorkButtons save={save(null)} buttons={[["Auto", "Resume work"]]} />
      )}

      {/* CALL MULTIPLE CUSTOMERS */}

      {!booked && s.mode === "Auto" && calls > 0 && (
        <WorkButtons
          key={waiting[0].num}
          save={save(waiting[0])}
          buttons={Array.from({ length: calls }, (_, i) => [
            "call:" + (i + 1),
            "Call next " + (i + 1),
          ])}
        />
      )}

      {/* LIVE QUEUE AND APPOINTMENTS */}

      {(["A", "B"] as const).map((kind) => {
        const list = s.visits.filter((v) => v.kind === kind);

        return (
          <div key={kind}>
            <h3>
              {kind === "A" ? "Live queue" : "Appointments"} ({list.length})
            </h3>

            {!list.length && <p>Nothing pending.</p>}

            {list.map((v) => {
              const left = kind === "A" ? s.remaining[v.num] : undefined;

              let label = v.state;

              if (left != null) {
                label =
                  left > 0
                    ? "Processing · " + left + " min left"
                    : "Ready to resume";
              }

              return (
                <article
                  key={v.num}
                  className="
                    my-3 grid gap-3
                    rounded-2xl
                    bg-[var(--soft)]
                  "
                >
                  {/* CUSTOMER DETAILS */}

                  <div className="flex items-center gap-3">
                    <strong
                      className="
                        rounded-lg
                        bg-[#B9165D]
                        p-2 text-white
                      "
                    >
                      {kind}
                      {String(v.num).padStart(3, "0")}
                    </strong>

                    <div className="min-w-0">
                      <strong>{v.customer || "Customer"}</strong>

                      <p>{v.service}</p>

                      <p className="capitalize">
                        {v.slot} {label}
                      </p>
                    </div>
                  </div>

                  {/* CUSTOMER CONTROLS */}

                  <WorkButtons
                    key={label.split(" · ")[0]}
                    save={save(v)}
                    buttons={actions(v)}
                    minutes={left != null}
                  />

                  {/* PROCESSING TIMER */}

                  {kind === "A" &&
                    s.timers &&
                    v.state === "serving" &&
                    left == null && (
                      <WorkButtons
                        save={save(v)}
                        buttons={[["process", "Start processing"]]}
                        minutes
                      />
                    )}
                </article>
              );
            })}
          </div>
        );
      })}
    </section>
  );
}

// MAIN WORKER DASHBOARD

export default async function Workday() {
  const db = await client();

  const { data, error } = await db.rpc("worker_board");

  const shifts: Shift[] = data ?? [];

  return (
    <main className="mx-auto max-w-2xl p-5">
      {/* NAVIGATION */}

      <nav>
        <a href="/account">← Back to account</a>

        <TicketRefresh />
      </nav>

      <h1>My workday</h1>

      <p>Today in Ghana</p>

      {/* ERROR HANDLING */}

      {error && <p role="alert">Could not load workday. {error.code}</p>}

      {!error && !shifts.length && <p>No active worker profile linked.</p>}

      {/* WORKER DASHBOARDS */}

      {shifts.map((s) => (
        <Board key={s.worker} s={s} />
      ))}
    </main>
  );
}

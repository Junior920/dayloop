import { VisitPass } from "@/components/VisitPass";
import { CardFinder } from "@/components/WorkspaceTools";
import WorkspaceInbox from "@/components/WorkspaceInbox";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import ManagerTeam from "@/components/ManagerTeam";
import TransferTicket, { type Move } from "@/components/TransferTicket";
import DeskTicket from "@/components/DeskTicket";
import DeskWalkIns from "@/components/DeskWalkIns";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { client, currentUser } from "@/lib/auth";

import TicketRefresh from "@/components/TicketRefresh";
import StaffForm from "@/components/StaffForm";

export const dynamic = "force-dynamic";

// CUSTOMER INFORMATION

type Item = {
  id: string;
  kind: "A" | "B";
  num: number;
  person: string | null;
  worker: string;
  service: string;
  expected: string | null;
  slot: string | null;
  eligible: boolean;
  state: string;
};

// BRANCH INFORMATION

type Desk = {
  id: string;
  day: string;
  shop: string;
  place: string;
  manager: boolean;
  open: boolean;
  items: Item[];
  next_ids: string[];
  moves: Record<string, Move>;
};
// STAFF ACTIONS

async function update(
  branch: string,
  day: string,
  action: string,
  id: string | null,
  expected: string | null,
  _previous: string,
  _form: FormData,
) {
  "use server";

  const db = await client(true);

  const { data, error } = await db.rpc("desk_update", {
    p_branch: branch,
    p_day: day,
    p_action: action,
    p_id: id,
    p_expected: expected,
  });

  revalidatePath("/branch");

  if (error) {
    return "Update unconfirmed. Refresh to check.";
  }

  if (!data) {
    return "Check your access, the time and the latest status.";
  }

  revalidatePath("/dashboard");
  revalidatePath("/bookings");
  revalidatePath("/account");

  return "Saved.";
}

// INDIVIDUAL BRANCH PANEL

function Panel({ desk }: { desk: Desk }) {
  const action = desk.open ? "close" : "open";

  return (
    <section className="w44Desk" id={"desk-" + desk.id}>
      {/* BRANCH INFORMATION */}

      <header>
        <p>
          {desk.shop}
          {" · "}
          {desk.manager ? "Manager" : "Receptionist"}
        </p>

        <h2>{desk.place}</h2>

        <p>
          {desk.day}
          {" · GMT "}
          <b data-open={desk.open}>{desk.open ? "Queue open" : "Queue closed"}</b>
        </p>
      </header>

      <div className="w44Links">
        <a href={"#queue-" + desk.id}>Live queue <b>{desk.items.filter(item => item.kind === "A").length}</b></a>
        <a href={"#visits-" + desk.id}>Appointments <b>{desk.items.filter(item => item.kind === "B").length}</b></a>
      </div>
      {/* MANAGER QUEUE CONTROLS */}

      {desk.manager && (
        <StaffForm
          key={action}
          save={update.bind(null, desk.id, desk.day, action, null, null)}
        >
          <button className="btn accent">
            {desk.open ? "Close queue" : "Open queue"}
          </button>
        </StaffForm>
      )}

      {/* MANAGER STAFF AVAILABILITY */}

      {desk.manager && <ManagerTeam branch={desk.id} day={desk.day} />}

      {/* WALK-IN AND FAMILY REGISTRATION */}

      {desk.open && <DeskWalkIns branch={desk.id} day={desk.day} />}

      {/* LIVE QUEUE AND APPOINTMENTS */}

      {["A", "B"].map((kind) => {
        const list = desk.items.filter((item) => item.kind === kind);

        return (
          <div key={kind} id={(kind === "A" ? "queue-" : "visits-") + desk.id} className="w44Group">
            <h3>
              {kind === "A" ? "Live queue" : "Appointments"}

              {" ("}
              {list.length}
              {")"}
            </h3>

            {!list.length && <p className="w44Hint">{kind === "A" ? "No active queue tickets." : "No pending appointments."}</p>}

            <CardFinder label={(kind === "A" ? "Queue at " : "Appointments at ") + desk.place}
              rows={list.map(item => ({
                id: item.id,
                text: [kind + String(item.num).padStart(3, "0"), item.person, item.worker, item.service].join(" "),
                status: item.state,
                card: (
              <article
                key={item.id}
                className="
                  my-3 grid gap-2
                  rounded-2xl
                  bg-[var(--soft)]
                "
              >
                <VisitPass code={kind + String(item.num).padStart(3, "0")}
                  name={item.person} appointment={kind === "B"} />

                {/* SERVICE AND WORKER */}

                <p>
                  {item.service}
                  {" · "}
                  {item.worker}
                </p>

                {/* CURRENT STATUS */}

                <p className="capitalize">
                  {item.slot && <strong>{item.slot} · </strong>}{item.state.replace(/_/g, " ")}
                </p>

                {/* LIVE QUEUE TICKET MANAGEMENT */}

                {item.kind === "A" && (
                  <DeskTicket
                    branch={desk.id}
                    item={item}
                    next={desk.next_ids.includes(item.id)}
                  />
                )}

                {/* CUSTOMER REASSIGNMENT */}

                {item.kind === "A" && item.state === "waiting" && (
                  <TransferTicket
                    branch={desk.id}
                    ticket={item.id}
                    number={item.num}
                    move={desk.moves[item.id]}
                  />
                )}

                {/* APPOINTMENT CHECK-IN */}

                {item.eligible && (
                  <StaffForm
                    save={update.bind(
                      null,
                      desk.id,
                      desk.day,
                      "arrive",
                      item.id,
                      item.expected,
                    )}
                  >
                    <button className="btn accent">Check in customer</button>
                  </StaffForm>
                )}
              </article>
                ),
              }))} />
          </div>
        );
      })}
    </section>
  );
}

// MAIN BRANCH DESK PAGE

export default async function BranchPage({ searchParams }: {
  searchParams: Promise<{ view?: string }>;
}) {
  const deskUser = await currentUser();
  if (!deskUser) {
    redirect("/sign-in");
  }

  const db = await client();

  if ((await searchParams).view === "notifications") {
    return (
      <div id="home" className="workday">
        <WorkspaceHeader user={deskUser} workspace="Branch desk" homeHref="/branch"
          inboxHref="/branch?view=notifications" />
        <main className="mx-auto w44Branch">
          <h1>Notifications</h1>
          <WorkspaceInbox back="/branch" label="Back to branch desk" />
        </main>
      </div>
    );
  }

  const { data, error } = await db.rpc("transfer_board");

  const desks: Desk[] = data ?? [];

  return (
    <div id="home" className="workday">
      <WorkspaceHeader user={deskUser} workspace="Branch desk" homeHref="/branch" inboxHref="/branch?view=notifications" />
      <main className="mx-auto w44Branch">
        {/* NAVIGATION */}

        <nav>
          <a href="/account?view=business">← Business workspace</a>

          <TicketRefresh />
        </nav>

        <h1>Branch desk</h1>

        <p>
          Times in GMT. Check-in opens 15 minutes before each appointment.
        </p>

        {/* ERROR HANDLING */}

        {error && <p role="alert">Could not load the branch desk.</p>}

        {!error && !desks.length && (
          <p>
            No branch desk available. Check your staff role and the business
            subscription.
          </p>
        )}

        {desks.length > 1 && <div className="w44Links">
          {desks.map(desk => <a key={desk.id} href={"#desk-" + desk.id}>{desk.shop} · {desk.place}</a>)}
        </div>}

        {desks.map((desk) => (
          <Panel key={desk.id} desk={desk} />
        ))}
      </main>
    </div>
  );
}

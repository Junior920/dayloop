import { revalidatePath } from "next/cache";
import { client } from "@/lib/auth";
import StaffForm from "./StaffForm";

type Row = {
  worker: string;
  person: string;
  setting: string;
  state: string;
  upcoming: number;
};

// UPDATE WORKER AVAILABILITY

async function save(
  branch: string,
  worker: string,
  day: string,
  expected: string,
  _previous: string,
  form: FormData,
) {
  "use server";

  const db = await client(true);

  const { data, error } = await db.rpc("manager_mode", {
    p_branch: branch,

    p_worker: worker,

    p_day: day,

    p_expected: expected,

    p_mode: form.get("mode"),
  });

  revalidatePath("/branch");

  if (error) {
    return "Update unconfirmed. Refresh to check.";
  }

  if (data === "ok") {
    revalidatePath("/account");

    revalidatePath("/dashboard");

    revalidatePath("/discover");

    return "Saved.";
  }

  if (data === "busy") {
    return "Check active tickets and appointments starting within 15 minutes.";
  }

  if (data === "denied") {
    return "Manager access required.";
  }

  if (data === "same") {
    return "Already set.";
  }

  return "The shift changed. Refresh and try again.";
}

// MANAGER STAFF PANEL

export default async function ManagerTeam({
  branch,
  day,
}: {
  branch: string;
  day: string;
}) {
  const db = await client();

  const { data, error } = await db.rpc("manager_team", {
    p_branch: branch,
  });

  if (error) {
    return <p role="alert">Could not load staff availability.</p>;
  }

  const rows: Row[] = data ?? [];

  return (
    <details
      className="
        rounded-2xl border
        border-current/20 p-4
      "
    >
      <summary
        className="
          cursor-pointer
          font-bold
        "
      >
        Staff availability ({rows.length})
      </summary>

      <p className="my-3 text-sm">
        Auto follows weekly hours. Changes reset at midnight in Ghana. Existing
        tickets and bookings stay assigned.
      </p>

      {/* BRANCH WORKERS */}

      {rows.map((row) => (
        <article
          key={row.worker}
          className="
            my-3 grid gap-3
            rounded-xl
            bg-[var(--soft)]
          "
        >
          {/* WORKER NAME AND STATUS */}

          <strong>
            {row.person}
            {" · "}
            {row.state}
          </strong>

          <p>Setting · {row.setting}</p>

          {/* UPCOMING APPOINTMENT WARNING */}

          {row.upcoming > 0 && (
            <p>
              Review today’s appointments
              {" ("}
              {row.upcoming}
              {") "}
              before changing availability.
            </p>
          )}

          {/* AVAILABILITY CONTROLS */}

          <StaffForm
            save={save.bind(null, branch, row.worker, day, row.setting)}
          >
            <div
              className="
                flex flex-wrap
                gap-2
              "
            >
              {["Auto", "On break", "Unavailable"].map((mode) => (
                <button
                  key={mode}
                  name="mode"
                  value={mode}
                  disabled={mode === row.setting}
                  className={
                    mode === row.setting ? "btn accent" : "btn outline"
                  }
                >
                  {mode}
                </button>
              ))}
            </div>
          </StaffForm>
        </article>
      ))}
    </details>
  );
}

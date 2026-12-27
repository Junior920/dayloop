import { redirect } from "next/navigation";
import { client } from "@/lib/auth";

// LINK OR UNLINK OWNER ACCOUNT

async function update(shop: string, form: FormData) {
  "use server";

  const db = await client(true);

  const link = form.get("mode") === "link";

  const { data, error } = await db.rpc("owner_worker", {
    p_worker: String(form.get("worker") ?? ""),
    p_link: link,
  });

  let result = link ? "linked" : "unlinked";

  if (error || !data) {
    result = "linkFailed";
  }

  redirect(
    "/dashboard?shop=" +
      encodeURIComponent(shop) +
      "&view=workers&worker=" +
      result +
      "#my-work",
  );
}

// COMPONENT PROPERTIES

type Props = {
  shop: string;
  status?: string;

  branches: {
    id: string;
    name: string;
  }[];

  workers: {
    id: string;
    branch_id: string;
    name: string;
    active: boolean;
  }[];
};

// OWNER WORKER MANAGEMENT

export default async function OwnerWork({
  shop,
  status,
  branches,
  workers,
}: Props) {
  const db = await client();

  const { data, error } = await db
    .from("branch_roles")
    .select("worker_id")
    .eq("role", "worker")
    .in(
      "branch_id",
      branches.map((b) => b.id),
    );

  if (error) {
    return <p role="alert">Could not load your worker links.</p>;
  }

  const mine = new Set(data.map((r) => r.worker_id));

  return (
    <section
      id="my-work"
      className="
        my-5 rounded-2xl
        bg-[var(--soft)] p-5
      "
    >
      <h2 className="text-xl font-bold">My worker profiles</h2>

      <p className="my-2 text-sm">
        If you serve customers, link your account to your worker profile at each branch.
      </p>

      {/* STATUS FEEDBACK */}

      <div role="status">
        {status === "linked" && "Worker profile linked."}

        {status === "unlinked" && "Account unlinked. Worker profile kept."}

        {status === "linkFailed" &&
          "Could not change this link. Check the selected profile."}
      </div>

      {/* BRANCH ACCOUNT CONNECTIONS */}

      <div className="dwProfiles">
      {branches.map((b) => {
        const team = workers.filter((w) => w.branch_id === b.id);

        const current = team.find((w) => mine.has(w.id));

        return (
          <form
            key={b.id}
            action={update.bind(null, shop)}
            className="
              mt-4 grid gap-3
              border-t border-current/20
              pt-4
            "
          >
            <strong>{b.name}</strong>

            {/* LINKED WORKER PROFILE */}

            {current && (
              <>
                <p>
                  {current.name}
                  {" · "}
                  {current.active ? "Active" : "Paused"}
                </p>

                <input type="hidden" name="worker" value={current.id} />

                <button name="mode" value="unlink" className="btn outline">
                  Unlink profile
                </button>
              </>
            )}

            {/* NO WORKERS AVAILABLE */}

            {!current && !team.length && (
              <p>Add a worker at this branch to link a profile.</p>
            )}

            {/* SELECT OWNER'S WORKER PROFILE */}

            {!current && team.length > 0 && (
              <>
                <select
                  name="worker"
                  required
                  defaultValue=""
                  aria-label={"Your profile at " + b.name}
                  className="
                    w-full min-w-0
                    rounded-xl border p-3
                    bg-[var(--soft)]
                  "
                >
                  <option value="" disabled>
                    Choose your profile
                  </option>

                  {team.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>

                <button name="mode" value="link" className="btn accent">
                  Link my profile
                </button>
              </>
            )}
          </form>
        );
      })}
      </div>
    </section>
  );
}

import { SettingsSave } from "./SettingsFields";
import TeamJump from "./TeamJump";
import WorkerCapacity, { type Capacity } from "./WorkerCapacity";
import WorkerInvite from "./WorkerInvite";
import OwnerWork from "./OwnerWork";
import LiveTeam, { type Member } from "./LiveTeam";
import { redirect } from "next/navigation";
import { client } from "@/lib/auth";

import WorkerExtras, { type ServiceOption } from "./WorkerExtras";

type Branch = {
  id: string;
  name: string;
  services: ServiceOption[];
};

type Worker = Capacity & {
  id: string;
  branch_id: string;
  name: string;
  job_title: string;
  active: boolean;
  listed: boolean;

  worker_services: {
    service_id: string;
  }[];
};

async function save(shop: string, branch: string, id: string, form: FormData) {
  "use server";

  const db = await client(true);

  if (!(await db.auth.getUser()).data.user) {
    redirect("/sign-in");
  }

  const name = String(form.get("name") ?? "").trim();

  const job_title = String(form.get("job_title") ?? "").trim();

  const back =
    "/dashboard?shop=" + encodeURIComponent(shop) + "&view=workers&worker=";

  if (
    name.length < 2 ||
    name.length > 80 ||
    job_title.length < 2 ||
    job_title.length > 60
  ) {
    redirect(back + "invalid");
  }

  // VALIDATE WORKER CAPACITY

  const limit = Number(form.get("max_customers"));

  if (!Number.isInteger(limit) || limit < 1 || limit > 5) {
    redirect(back + "failed");
  }

  // SAVE WORKER INFORMATION AND CAPACITY

  const values = {
    name,

    job_title,

    active: form.has("active"),

    listed: form.has("listed"),

    max_customers: limit,

    allow_batch_calls: limit > 1 && form.has("allow_batch_calls"),

    allow_parallel: limit > 1 && form.has("allow_parallel"),

    allow_processing: form.has("allow_processing"),
  };

  const table = db.from("workers");

  const query = id
    ? table.update(values).eq("id", id).eq("branch_id", branch)
    : table.insert({
        ...values,
        branch_id: branch,
      });

  const { error } = await query.select("id").single();

  redirect(
    back +
      (error?.code === "DL001"
        ? "plan"
        : error?.code === "DL002"
          ? "limit"
          : error
            ? "failed"
            : "saved"),
  );
}

async function syncTeam(
  shop: string,
  id?: string,
  mode?: string,
): Promise<Member[] | null> {
  "use server";

  const db = await client();

  const { data, error } = await db.rpc("team_today", {
    p_shop: shop,
    p_worker: id ?? null,
    p_mode: mode ?? null,
  });

  return error ? null : data;
}

export default async function Workers({
  shop,
  branches,
  status,
}: {
  shop: string;
  branches: Branch[];
  status?: string;
}) {
  if (!branches.length) {
    return <p>Add a branch first.</p>;
  }

  const db = await client();

  const { data, error } = await db
    .from("workers")
    .select(
      `
    id,
    branch_id,
    name,
    job_title,
    active,
    listed,
    max_customers,
    allow_batch_calls,
    allow_parallel,
    allow_processing,
    worker_services(
      service_id
    )
    `,
    )
    .in(
      "branch_id",
      branches.map((branch) => branch.id),
    )
    .order("name");

  if (error) {
    return <p role="alert">Couldn’t load workers. Please refresh.</p>;
  }

  const input = "mt-1 w-full rounded-xl border border-stone-400 p-3";

  return (
    <>
      <nav className="w39Team" aria-label="Worker shortcuts">
        <a href="#today-team">Today’s team</a>
        {branches.map(branch => (
          <a key={branch.id} href={"#team-" + branch.id}>{branch.name}</a>
        ))}
      </nav>
      {/* OWNER WORKER ACCOUNT */}

      <OwnerWork
        shop={shop}
        branches={branches}
        workers={data}
        status={status}
      />

      {/* STATUS MESSAGES */}

      <div id="today-team" tabIndex={-1}>
        <LiveTeam key={shop} sync={syncTeam.bind(null, shop)} />
      </div>

      <div role="status">
        {status === "plan" &&
          "Check your subscription before activating a worker."}

        {status === "limit" &&
          "Active worker limit reached across all branches."}
        {status === "saved" && "Worker saved."}

        {status === "assigned" && "Services saved."}

        {status === "assignmentFailed" &&
          "Couldn’t save services. Refresh and try again."}

        {status === "invalid" && "Check the name and job title."}

        {status === "failed" && "Couldn’t save this worker. Please try again."}
      </div>

      {/* BRANCHES */}

      {branches.map((branch) => {
        const team: Worker[] = data.filter(
          (worker) => worker.branch_id === branch.id,
        );

        return (
          <section
            key={branch.id}
            id={"team-" + branch.id} tabIndex={-1}
            className="
              dpBranch mb-5 rounded-2xl
              border border-[#E2E7F0]
              bg-[#F8FAFC] p-5
            "
          >
            <h2 className="text-xl font-bold wrap-anywhere">{branch.name}</h2>

            <p className="my-3 text-sm">
              {team.length
                ? team.filter((worker) => worker.active).length + " active · " + team.filter((worker) => !worker.active).length + " paused"
                : "No workers yet."}
            </p>

            {/* WORKERS */}

            <div className="dpPeople">
            <TeamJump branch={branch.name} branchId={branch.id}
              members={team.map(({ id, name, job_title, active }) => ({
                id, name, title: job_title ?? "", active,
              }))} />
            {[null, ...team].map((worker) => (
              <details
                key={worker?.id ?? "new"}
                data-op11-worker=""
                id={"do-person-" + branch.id + "-" + (worker?.id ?? "new")} data-active={worker?.active}
                className={worker ? "dlEditor" : "dlEditor v21New"}
              >
                <summary
                  className="
                    flex cursor-pointer
                    flex-wrap items-center
                    justify-between gap-2
                  "
                >
                  {worker ? (
                    <>
                      <b aria-hidden className="dpInitial">{Array.from((worker.name || "").trim())[0]?.toUpperCase()}</b>
                      <strong>{worker.name}</strong>
                      <span className="v21Role">
                        <span>{worker.job_title || "Team member"}</span>
                        <b>{worker.active ? "Active" : "Paused"}</b>
                        <span className="w34Assignments">{worker.worker_services.length === 0
                          ? "No services assigned"
                          : worker.worker_services.length + (worker.worker_services.length === 1 ? " service" : " services")}</span>
                      </span>
                    </>
                  ) : <strong>Add worker</strong>}
                </summary>

                {/* WORKER INFORMATION */}

                <form
                  action={save.bind(null, shop, branch.id, worker?.id ?? "")}
                  className="
                    mt-4 grid gap-4
                    lg:grid-cols-2
                  "
                >
                  <label>
                    Display name
                    <input
                      className={input}
                      name="name"
                      required
                      minLength={2}
                      maxLength={80}
                      defaultValue={worker?.name}
                    />
                  </label>

                  <label>
                    Job title
                    <input
                      className={input}
                      name="job_title"
                      required
                      minLength={2}
                      maxLength={60}
                      defaultValue={worker?.job_title}
                    />
                  </label>

                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      name="active"
                      defaultChecked={worker?.active ?? true}
                    />
                    Active worker
                  </label>

                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      name="listed"
                      defaultChecked={worker?.listed ?? false}
                    />
                    Show name, job title and status on public services
                  </label>

                  {/* CUSTOMER CAPACITY SETTINGS */}

                  <WorkerCapacity initial={worker} />

                  <SettingsSave label="Save worker" />
                </form>

                {/* EMPLOYEE ACCOUNT INVITATION */}

                {worker && <WorkerInvite id={worker.id} />}

                {/* PHOTOGRAPH AND SERVICES */}

                {worker && (
                  <WorkerExtras
                    shop={shop}
                    id={worker.id}
                    services={branch.services}
                    selected={worker.worker_services.map(
                      (row) => row.service_id,
                    )}
                  />
                )}
              </details>
            ))}
            </div>
          </section>
        );
      })}
    </>
  );
}

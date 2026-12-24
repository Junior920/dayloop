import WorkerChoice from "./WorkerChoice";
import Link from "next/link";
import { client } from "@/lib/auth";

type Row = {
  branch_id: string;
  branch_name: string;
  service_id: string | null;
  service_name: string | null;
  minutes: number | null;
  price_pesewas: number | null;
};

type Props = {
  slug: string;
  branch?: string;
  service?: string;
};

function price(amount: number | null) {
  return amount === null ? "—" : "GH₵" + (amount / 100).toFixed(2);
}

export default async function BranchMenu({ slug, branch, service }: Props) {
  const db = await client();

  // LOAD BRANCHES AND SERVICES

  const { data, error } = await db
    .from("branch_menu")
    .select("branch_id,branch_name,service_id,service_name,minutes,price_pesewas")
    .eq("public_slug", slug)
    .order("branch_name")
    .order("service_name");

  if (error) {
    return <p role="alert">Couldn’t load prices. Please refresh.</p>;
  }

  const rows: Row[] = data;

  const branches = new Map(rows.map((row) => [row.branch_id, row.branch_name]));

  if (!branches.size) {
    return <p>No branches listed yet.</p>;
  }

  const id = branch ?? (branches.size === 1 ? rows[0].branch_id : "");

  const items = rows.filter((row) => row.branch_id === id && row.service_id);

  const selected = items.find((row) => row.service_id === service);

  // LOAD ELIGIBLE WORKERS

  const team = selected?.service_id
    ? await db
        .from("service_team")
        .select("worker_id, name, job_title, status")
        .eq("public_slug", slug)
        .eq("branch_id", id)
        .eq("service_id", selected.service_id)
        .order("name")
    : null;

  const base = "/discover?shop=" + encodeURIComponent(slug);

  const style = (active: boolean) =>
    "rounded-2xl border p-4 transition-colors " +
    (active
      ? "border-[#B9165D] bg-[#B9165D] text-white"
      : "border-stone-400/50 hover:border-[var(--accent)]");

  return (
    <section
      className="
        mt-3 grid gap-4
        border-t border-stone-400/30
        pt-5
      "
    >
      {/* BRANCH SELECTION */}

      <strong className="text-xl">Choose a branch</strong>

      <div className="flex flex-wrap gap-3">
        {Array.from(branches, ([key, name]) => (
          <Link
            key={key}
            scroll={false}
            prefetch={false}
            href={base + "&branch=" + key}
            aria-current={id === key ? "true" : undefined}
            className={style(id === key)}
          >
            {name}
          </Link>
        ))}
      </div>

      {branch && !branches.has(branch) && <p>Please choose a listed branch.</p>}

      {/* SERVICE SELECTION */}

      {branches.has(id) && (
        <>
          <strong className="text-xl">Services at {branches.get(id)}</strong>

          {!items.length && <p>No active services at this branch yet.</p>}

          {items.map((item) => (
            <Link
              key={item.service_id}
              scroll={false}
              prefetch={false}
              href={base + "&branch=" + id + "&service=" + item.service_id}
              aria-current={selected === item ? "true" : undefined}
              className={
                style(selected === item) +
                " flex flex-wrap items-center justify-between gap-3"
              }
            >
              <span>
                {item.service_name}
                {" · "}
                {item.minutes} min
              </span>

              <strong>{price(item.price_pesewas)}</strong>
            </Link>
          ))}

          {service && !selected && <p>That service is unavailable here.</p>}

          {/* SELECTION SUMMARY */}

          {selected && (
            <div
              role="status"
              className="
                rounded-2xl
                bg-[var(--soft)]
                p-4
              "
            >
              <strong>Your selection · {branches.get(id)}</strong>

              <div>
                {selected.service_name}
                {" · "}
                {selected.minutes} min
                {" · "}
                {price(selected.price_pesewas)}
              </div>
            </div>
          )}
        </>
      )}

      {/* WORKER SELECTION */}

      {team &&
        (team.error ? (
          <p role="alert">Couldn’t load workers.</p>
        ) : (
          <WorkerChoice team={team.data} />
        ))}

      <p className="text-sm">Selecting a time does not reserve it.</p>
    </section>
  );
}

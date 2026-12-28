import { VisitOptions, VisitSteps } from "@/components/VisitSteps";
import {
  MapPin,
  Check,
  ChevronRight,
  Clock3,
} from "lucide-react";

import WorkerChoice, { ServicePicker } from "./WorkerChoice";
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
  filters?: string;
  mode?: "appointment" | "queue";
  worker?: string;
  slug: string;
  branch?: string;
  service?: string;
};

function price(amount: number | null) {
  return amount === null ? "—" : "GH₵" + (amount / 100).toFixed(2);
}

export default async function BranchMenu({ slug, branch, service, worker, mode = "appointment", filters = "" }: Props) {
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

  const base =
    "/discover?" +
    new URLSearchParams({
      ...Object.fromEntries(
        new URLSearchParams(filters)
      ),
      shop: slug,
    }).toString();

  const selection = new URLSearchParams(base.split("?")[1]);
  if (id && branches.has(id)) selection.set("branch", id);
  if (selected?.service_id) selection.set("service", selected.service_id);

  const modeQuery = new URLSearchParams(selection);
  if (worker && typeof worker === "string" && selected) modeQuery.set("worker", worker);

  return (
    <section id="visit-details" tabIndex={-1}
      className="dxVisit v100Detail"
      aria-label="Plan your visit"
    >
      <VisitSteps step={2} />
      <VisitOptions mode={mode} query={modeQuery.toString()} />
      {(!branches.has(id) || branches.size > 1 && !branch) && (
        <>
      {/* BRANCH SELECTION */}

      <h2>Choose a branch</h2>

      <div className="dxBranches">
        {Array.from(branches, ([key, name]) => (
          <Link
            key={key}
            prefetch={false}
            href={base + "&branch=" + encodeURIComponent(key) + "#visit-details"}
            aria-current={
              id === key ? "true" : undefined
            }
          >
            <MapPin size={19} aria-hidden />

            <span>{name}</span>

            {id === key && (
              <Check size={18} aria-hidden />
            )}
          </Link>
        ))}
      </div>

      {branch && !branches.has(branch) && (
        <p>Please choose a listed branch.</p>
      )}

        </>
      )}

      {branches.has(id) && !selected && (
        <div className="v100Summary">
          <strong>{branches.get(id)}</strong>
          {branches.size > 1 && <Link href={base + "#visit-details"}>Change branch</Link>}
        </div>
      )}
      {/* SERVICE SELECTION */}

      {branches.has(id) && !selected && (
        <>
          <h2>Choose a service</h2>

          {!items.length && (
            <p>No active services at this branch yet.</p>
          )}

          <ServicePicker key={id} rows={items.map(item => ({
            id: item.service_id ?? "",
            name: item.service_name ?? "",
            price: item.price_pesewas,
            duration: item.minutes,
            selected: false,
            card: (
              <Link
                key={item.service_id}
                prefetch={false}
                href={
                  base +
                  "&branch=" +
                  id +
                  "&service=" +
                  item.service_id + "#visit-details"
                }
              >
                <span>
                  <strong>{item.service_name}</strong>

                  <small>
                    <Clock3 size={14} aria-hidden />

                    {item.minutes == null
                      ? "Duration unavailable"
                      : item.minutes + " min"}
                  </small>
                </span>

                <b>{price(item.price_pesewas)}</b>

                <ChevronRight size={19} aria-hidden />
              </Link>
            ),
          }))} />

          {service && !selected && (
            <p>That service is unavailable here.</p>
          )}
        </>
      )}

      {/* SELECTION SUMMARY */}

      {selected && (
        <div className="dxSummary" role="status">
          <strong>
            {branches.get(id)} &middot;{" "}
            {selected.service_name}
          </strong>

          <span>
            {selected.minutes != null &&
              selected.minutes + " min / "}

            {price(selected.price_pesewas)}
          </span>
          <div className="v100Edits">
            {branches.size > 1 && <Link href={base + "#visit-details"}>Change branch</Link>}
            <Link href={base + "&branch=" + encodeURIComponent(id) + "#visit-details"}>Change service</Link>
          </div>
        </div>
      )}

      {/* EXISTING WORKER SELECTION */}

      {team && (
        team.error ? (
          <p role="alert">
            Could not load workers. Please refresh.
          </p>
        ) : (
          <WorkerChoice
            key={id + "/" + selected?.service_id}
            mode={mode}
            trail={selection.toString()}
            service={selected?.service_id ?? ""}
            choice={typeof worker === "string" ? worker : undefined}
            team={team.data ?? []}
          />
        )
      )}


    </section>
  );
}

"use client";

import TimePicker from "./TimePicker";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

export type Candidate = {
  worker_id: string;
  name: string;
  job_title: string;
  status: string;
};

export default function WorkerChoice({ team }: { team: Candidate[] }) {
  const params = useSearchParams();

  const service = params.get("service");
  const choice = params.get("worker");

  const options = [
    {
      worker_id: "any",
      name: "Any available worker",
      job_title: "No preference",
      status: "",
    },
    ...team,
  ];

  const selected = options.find((worker) => worker.worker_id === choice);

  if (!team.length) {
    return <p>No workers listed for this service yet.</p>;
  }

  return (
    <div className="grid gap-3">
      <strong className="text-xl">Choose a worker</strong>

      <p className="text-sm">
        Status when this page loaded. You can select a preference for a future
        visit.
      </p>

      {/* WORKER SELECTION */}

      {options.map((worker) => {
        const query = new URLSearchParams(params.toString());

        query.set("worker", worker.worker_id);

        const active = selected === worker;

        return (
          <Link
            key={worker.worker_id}
            href={"/discover?" + query.toString()}
            scroll={false}
            prefetch={false}
            aria-current={active ? "true" : undefined}
            className={
              "flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 " +
              (active
                ? "border-[#a83d13] bg-[#a83d13] text-white"
                : "border-stone-400/50 hover:border-[var(--accent)]")
            }
          >
            <div className="min-w-0 wrap-anywhere">
              <strong>{worker.name}</strong>

              <div className="text-sm">{worker.job_title}</div>
            </div>

            {worker.status && <span className="text-sm">{worker.status}</span>}
          </Link>
        );
      })}

      <div role="status">
        {selected
          ? "Preference · " + selected.name
          : choice
            ? "Please choose again."
            : ""}
      </div>

      {/* LIVE QUEUE AND APPOINTMENT OPTIONS */}

      {selected && service && (
        <>
          <Link
            className="btn accent"
            href={"/queue?service=" + service + "&worker=" + selected.worker_id}
          >
            Join live queue
          </Link>

          <TimePicker
            key={service + selected.worker_id}
            service={service}
            worker={selected.worker_id}
            name={selected.name}
          />
        </>
      )}
    </div>
  );
}

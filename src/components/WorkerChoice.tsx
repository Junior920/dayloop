"use client";

import TimePicker from "./TimePicker";
import { useState } from "react";
import {
  UsersRound,
  Check,
  CalendarDays,
  Ticket,
  ArrowRight,
} from "lucide-react";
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

  const [mode, setMode] = useState<"appointment" | "queue">(
    "appointment"
  );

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
    <div className="dvWorkers">
      <h2>Choose your worker</h2>

      <p className="dvHint">
        Pick a team member or choose any available worker.
      </p>

      <div className="dvTeam">
        {options.map((worker) => {
          const query = new URLSearchParams(params.toString());

          query.set("worker", worker.worker_id);

          const active = selected === worker;
          const any = worker.worker_id === "any";

          const initials = worker.name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part.charAt(0))
            .join("")
            .toUpperCase();

          return (
            <Link
              key={worker.worker_id}
              href={"/discover?" + query.toString()}
              scroll={false}
              prefetch={false}
              aria-current={active ? "true" : undefined}
              className="dvWorker"
            >
              <span className="dvAvatar" aria-hidden="true">
                {any ? <UsersRound size={23} /> : initials}
              </span>

              <span className="dvIdentity">
                <strong>{worker.name}</strong>

                <span>{worker.job_title}</span>

                {worker.status && (
                  <span className="dvAvailability">
                    {worker.status}
                  </span>
                )}
              </span>

              <span className="dvCheck" aria-hidden="true">
                {active && <Check size={15} strokeWidth={3} />}
              </span>
            </Link>
          );
        })}
      </div>

      <p className="dvHint">
        Status reflects availability when you opened this page. Choose a date to check appointment times.
      </p>

      {choice && !selected && (
        <p role="alert">Please choose a worker again.</p>
      )}

      {selected && service && (
        <div className="dvBooking">
          <h2>How would you like to visit?</h2>

          <div className="dvModes" role="group" aria-label="Visit type">
            <button
              type="button"
              aria-pressed={mode === "appointment"}
              onClick={() => setMode("appointment")}
            >
              <CalendarDays size={20} />
              Appointment
            </button>

            <button
              type="button"
              aria-pressed={mode === "queue"}
              onClick={() => setMode("queue")}
            >
              <Ticket size={20} />
              Live queue
            </button>
          </div>

          {mode === "queue" && (
            <div className="dvQueue">
              <strong>Join the live queue</strong>

              <p className="dvHint">
                Check the current queue and join remotely
                when available.
              </p>

              <Link
                className="dvPrimary"
                href={
                  "/queue?" +
                  new URLSearchParams({
                    service,
                    worker: selected.worker_id,
                  })
                }
              >
                Continue to queue
                <ArrowRight size={19} />
              </Link>
            </div>
          )}
          <div className="dvSchedule" hidden={mode !== "appointment"}>
            <TimePicker
              key={service + "/" + selected.worker_id}
              service={service}
              worker={selected.worker_id}
              name={selected.name}
            />
          </div>
        </div>
      )}
    </div>
  );
}

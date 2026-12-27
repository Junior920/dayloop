"use client";

import TimePicker from "./TimePicker";
import { Fragment, useState, type ReactNode } from "react";
import { matchesText } from "./WorkspaceTools";
import "./visit-tools.css";
import {
  UsersRound,
  Check,
  CalendarDays,
  Ticket,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type ServiceRow = {
  id: string;
  name: string;
  price: number | null;
  duration: number | null;
  selected: boolean;
  card: ReactNode;
};

export function ServicePicker({ rows }: { rows: ServiceRow[] }) {
  const [term, setTerm] = useState("");
  const [sort, setSort] = useState("name");
  const visible = rows.filter(row => matchesText(row.name, term));
  if (sort === "price" || sort === "duration") {
    visible.sort((a, b) => (a[sort] ?? Infinity) - (b[sort] ?? Infinity));
  }
  const selected = rows.find(row => row.selected);
  if (!rows.length) return null;
  return (
    <>
      {rows.length > 1 && (
        <div className="v49Tools" role="search" aria-label="Services at this branch">
          <input type="search" value={term} onChange={e => setTerm(e.target.value)}
            aria-label="Find a service" placeholder="Find a service" />
          <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort services">
            <option value="name">Name A–Z</option>
            <option value="price">Lowest price</option>
            <option value="duration">Shortest visit</option>
          </select>
          {(term || sort !== "name") && (
            <button type="button" onClick={() => { setTerm(""); setSort("name"); }}>Reset</button>
          )}
        </div>
      )}
      {term && <p className="v49Info" role="status">
        {visible.length ? visible.length + " of " + rows.length + " services" : "No matching services."}
        {selected && !visible.includes(selected) && " Still selected · " + selected.name}
      </p>}
      <div className="dxServices">{visible.map(row => <Fragment key={row.id}>{row.card}</Fragment>)}</div>
    </>
  );
}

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

  const [term, setTerm] = useState("");
  const options = [
    {
      worker_id: "any",
      name: "Any available worker",
      job_title: "No preference",
      status: "",
    },
    ...team,
  ];

  const matches = options.filter(person =>
    person.worker_id !== "any" && matchesText([person.name, person.job_title].join(" "), term)
  );
  const selected = options.find((worker) => worker.worker_id === choice);

  if (!team.length) {
    return <p>No workers listed for this service yet.</p>;
  }


  return (
    <div className="dvWorkers">
      <h2>Choose your worker</h2>

      <p className="dvHint">Choose someone or let the business assign an available worker.</p>
      {team.length > 2 && (
        <div className="v49Tools" role="search" aria-label="Workers for this service">
          <input type="search" value={term} aria-label="Search workers by name or role"
            placeholder="Name or role" onChange={e => setTerm(e.target.value)} />
          {term && <button type="button" onClick={() => setTerm("")}>Clear</button>}
        </div>
      )}
      {term && <p role="status" className="v49Info">
        {matches.length ? matches.length + (matches.length === 1 ? " worker" : " workers") : "No matching workers."}
        {selected && selected.worker_id !== "any" && !matches.includes(selected) && " Still selected · " + selected.name}
      </p>}
      <div className="dvTeam">
        {[options[0], ...matches].map((worker) => {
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
        Status was checked when this page opened. Choose a date to see appointment times.
      </p>

      {choice && !selected && (
        <p role="alert">Please choose a worker again.</p>
      )}

      {selected && service && (
        <div className="dvBooking">
          <h2>How would you like to visit?</h2>
          <p className="v49Choice">Worker · <strong>{selected.name}</strong></p>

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
                Join remotely when the queue is open. Your ticket holds a place in line without reserving a time.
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

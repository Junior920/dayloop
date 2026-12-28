"use client";

import TimePicker from "./TimePicker";
import { Fragment, useState, type ReactNode } from "react";
import { matchesText } from "./WorkspaceTools";
import "./visit-tools.css";
import {
  UsersRound,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";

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

export default function WorkerChoice({ team, mode, trail, choice, service }: {
  choice?: string;
  service: string;
  team: Candidate[];
  mode: "appointment" | "queue";
  trail: string;
}) {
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
      {!selected && (<>
      <h2>Choose a professional</h2>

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
      </p>}
      <div className="dvTeam">
        {[options[0], ...matches].map((worker) => {
          const query = new URLSearchParams(trail);

          query.set("worker", worker.worker_id);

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
              href={"/discover?" + query.toString() + "#visit-details"}
              prefetch={false}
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
                <ArrowRight size={16} />
              </span>
            </Link>
          );
        })}
      </div>

      <p className="dvHint">
        {mode === "queue" ? "Queue availability is checked before you join." : "Choose a professional to see available times."}
      </p>

      {choice && (
        <p role="alert">Please choose a worker again.</p>
      )}

      </>)}
      {selected && service && (
        <div className="dvBooking">
          <div className="v100Summary">
            <strong>{selected.name}</strong>
            <Link href={"/discover?" + trail + "#visit-details"}>Change professional</Link>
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
                    trail,
                  })
                }
              >
                Review queue details
                <ArrowRight size={19} />
              </Link>
            </div>
          )}
          {mode === "appointment" && <div className="dvSchedule">
            <TimePicker
              key={service + "/" + selected.worker_id}
              service={service}
              worker={selected.worker_id}
              name={selected.name}
              trail={trail}
            />
          </div>}
        </div>
      )}
    </div>
  );
}

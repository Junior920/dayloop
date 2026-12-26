"use client";

import { useState } from "react";
import "./owner-operations.css";

type Member = { id: string; name: string; title: string; active: boolean };

export default function TeamJump({ branch, branchId, members }: {
  branch: string;
  branchId: string;
  members: Member[];
}) {
  const [term, setTerm] = useState("");
  const query = term.trim().toLowerCase();
  const matches = members.filter(person =>
    (person.name + " " + person.title).toLowerCase().includes(query)
  );

  function open(id: string) {
    const panel = document.getElementById("do-person-" + branchId + "-" + id);
    if (!(panel instanceof HTMLDetailsElement)) return;
    panel.open = true;
    panel.querySelector("summary")?.focus({ preventScroll: true });
    panel.scrollIntoView({ block: "start" });
  }

  if (!members.length) return null;
  return (
    <div className="doTeam">
      <div className="doSearch">
        <input type="search" aria-label={"Find a worker at " + branch}
          value={term} onChange={event => setTerm(event.target.value)}
          placeholder="Find by name or role" />
        {term && <button type="button" onClick={() => setTerm("")}>Clear</button>}
      </div>
      {query && (
        <>
          <p role="status">{matches.length ? matches.length + (matches.length === 1 ? " match" : " matches") : "No matching workers at this branch."}</p>
          <div className="doMatches">
            {matches.map(person => (
              <button type="button" key={person.id} onClick={() => open(person.id)}>
                <strong>{person.name}</strong>
                <span>{person.title && person.title + " · "}{person.active ? "Active" : "Paused"}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

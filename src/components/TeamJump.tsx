"use client";

import { useEffect, useState } from "react";
import "./owner-operations.css";

type Member = { id: string; name: string; title: string; active: boolean };

function matchesWorker(person: Member, query: string, filter: string) {
  if (filter !== "all" && person.active !== (filter === "active")) return false;
  const normalized = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const text = normalized(person.name + " " + person.title);
  return normalized(query).split(/\s+/).every(word => text.includes(word));
}

export default function TeamJump({ branch, branchId, members }: {
  branch: string;
  branchId: string;
  members: Member[];
}) {
  const [term, setTerm] = useState("");
  const query = term.trim().toLowerCase();
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    // Keep editors mounted so filtering preserves unfinished changes.
    const panels = members.map(person => {
      const panel = document.getElementById("do-person-" + branchId + "-" + person.id);
      const show = matchesWorker(person, query, filter);
      if (panel) panel.hidden = !show;
      return panel;
    });
    return () => {
      panels.forEach(panel => { if (panel) panel.hidden = false; });
    };
  }, [members, branchId, filter, query]);

  if (!members.length) return null;
  const count = members.filter(person => matchesWorker(person, query, filter)).length;
  return (
    <div className="v21Tools">
      <input type="search" aria-label={"Search workers at " + branch}
        value={term} onChange={event => setTerm(event.target.value)}
        placeholder="Name or role" />
      <select aria-label={"Worker status at " + branch} value={filter}
        onChange={event => setFilter(event.target.value)}>
        <option value="all">All staff</option>
        <option value="active">Active</option>
        <option value="paused">Paused</option>
      </select>
      {(query || filter !== "all") && (
        <div className="v21Count">
          <span role="status">{count ? count + (count === 1 ? " worker" : " workers") : "No matching workers"}</span>
          <button type="button" onClick={() => { setTerm(""); setFilter("all"); }}>Clear filters</button>
        </div>
      )}
    </div>
  );
}

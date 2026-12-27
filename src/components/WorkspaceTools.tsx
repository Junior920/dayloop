"use client";

import { useState, type ReactNode } from "react";
import "./workspace-tools.css";

export function PlanComparison({ children }: { children: ReactNode }) {
  const [annual, setAnnual] = useState(false);
  return (
    <div className="w44Compare" data-annual={annual}>
      <div className="w44Switch" role="group" aria-label="Price comparison">
        <button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)}>Monthly</button>
        <button type="button" aria-pressed={annual} onClick={() => setAnnual(true)}>Annual</button>
      </div>
      <p className="w44Hint">Compare prices here. Choose your billing cycle at checkout.</p>
      {children}
    </div>
  );
}

export function searchText(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
}

export function matchesText(value: string, query: string) {
  const text = searchText(value);
  return searchText(query).split(/\s+/).every(word => text.includes(word));
}

type Row = { id: string; text: string; status: string; card: ReactNode };

export function CardFinder({ rows, label, staff = false }: {
  rows: Row[]; label: string; staff?: boolean;
}) {
  const [term, setTerm] = useState("");
  const [status, setStatus] = useState("");
  const statuses = Array.from(new Set(rows.map(row => row.status).filter(Boolean)));
  const active = statuses.includes(status) ? status : "";
  const found = rows.map(row => (!active || row.status === active) && matchesText(row.text, term));
  const count = found.filter(Boolean).length;
  const filtered = !!(active || term);
  if (!rows.length) return null;
  return (
    <div className="w44Finder">
      {(rows.length > 1 || filtered) && (
        <div className="w44Tools" role="search" aria-label={label}>
          <input type="search" aria-label={"Search " + label} value={term}
            placeholder={staff ? "Email, role or branch" : "Ticket, customer, service or worker"}
            onChange={e => setTerm(e.target.value)} />
          {statuses.length > 1 && (
            <select value={active} aria-label={label + " status"} onChange={e => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {statuses.map(value => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1).replace(/_/g, " ")}</option>)}
            </select>
          )}
          {filtered && <button type="button" onClick={() => {setTerm(""); setStatus("");}}>Reset</button>}
        </div>
      )}
      {filtered && <p role="status" className="w44Hint">{count ? count + " of " + rows.length + " shown" : "No matches. Try another search or reset the filters."}</p>}
      <div className="w44Grid">
        {rows.map((row, i) => (
          <div key={row.id} hidden={!found[i]} className={staff ? "w39Staff w44Staff" : "w44Item"}>{row.card}</div>
        ))}
      </div>
    </div>
  );
}

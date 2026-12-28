"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import "./workspace-tools.css";
import "./operations-panel.css";

const Needs = createContext({ workers: 0, branches: 0 });

export function CapacityCheck({ workers, branches }: {
  workers?: number | null; branches?: number | null;
}) {
  const goal = useContext(Needs);
  if (!goal.workers && !goal.branches) return null;
  const over = (workers != null && goal.workers > workers) ||
    (branches != null && goal.branches > branches);
  const unknown = (goal.workers > 0 && workers == null) ||
    (goal.branches > 0 && branches == null);
  return (
    <p className="op75Fit" data-fit={over ? "no" : unknown ? "ask" : "yes"}>
      {over ? "Below your required capacity" : unknown ? "Confirm capacity with Dayloop" : "Fits your selected capacity"}
    </p>
  );
}

export function PlanComparison({ children }: { children: ReactNode }) {
  const [annual, setAnnual] = useState(false);
  const [workers, setWorkers] = useState("");
  const [branches, setBranches] = useState("");
  return (
    <div className="w44Compare" data-annual={annual}>
      <div className="w44Switch" role="group" aria-label="Price comparison">
        <button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)}>Monthly</button>
        <button type="button" aria-pressed={annual} onClick={() => setAnnual(true)}>Annual</button>
      </div>
      <p className="w44Hint">Select your billing cycle at checkout.</p>
      <details className="op75Needs">
        <summary>Check which plans fit your team</summary>
        <div className="op75Fields">
          <label>Workers needed
            <input type="text" inputMode="numeric" maxLength={6} placeholder="Any" value={workers}
              onChange={e => { if (/^\d*$/.test(e.target.value)) setWorkers(e.target.value); }} />
          </label>
          <label>Branches needed
            <input type="text" inputMode="numeric" maxLength={6} placeholder="Any" value={branches}
              onChange={e => { if (/^\d*$/.test(e.target.value)) setBranches(e.target.value); }} />
          </label>
          <button type="button" className="op75Button" disabled={!workers && !branches}
            onClick={() => { setWorkers(""); setBranches(""); }}>Reset</button>
        </div>
      </details>
      <Needs.Provider value={{ workers: Number(workers), branches: Number(branches) }}>
        {children}
      </Needs.Provider>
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

type Row = { role?: string; id: string; text: string; status: string; card: ReactNode };

export function CardFinder({ rows, label, staff = false }: {
  rows: Row[]; label: string; staff?: boolean;
}) {
  const [term, setTerm] = useState("");
  const [status, setStatus] = useState("");
  const [role, setRole] = useState("");
  const roles = Array.from(new Set(rows.map(row => row.role).filter((v): v is string => !!v))).sort();
  const selectedRole = roles.includes(role) && roles.length > 1 ? role : "";
  const statuses = Array.from(new Set(rows.map(row => row.status).filter(Boolean)));
  const active = statuses.includes(status) ? status : "";
  const found = rows.map(row => (!selectedRole || row.role === selectedRole) && (!active || row.status === active) && matchesText(row.text, term));
  const count = found.filter(Boolean).length;
  const filtered = !!(active || term || selectedRole);
  if (!rows.length) return null;
  return (
    <div className="w44Finder">
      {(rows.length > 1 || filtered) && (
        <div className={staff ? "w44Tools op75StaffTools" : "w44Tools"} role="search" aria-label={label}>
          <input type="search" aria-label={"Search " + label} value={term}
            placeholder={staff ? "Email, role or branch" : "Ticket, customer, service or worker"}
            onChange={e => setTerm(e.target.value)} />
          {staff && roles.length > 1 && (
            <select aria-label="Filter by role" value={selectedRole} onChange={e => setRole(e.target.value)}>
              <option value="">All roles</option>
              {roles.map(value => <option key={value} value={value}>{value}</option>)}
            </select>
          )}
          {statuses.length > 1 && (
            <select value={active} aria-label={label + " status"} onChange={e => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {statuses.map(value => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1).replace(/_/g, " ")}</option>)}
            </select>
          )}
          {filtered && <button type="button" onClick={() => {setTerm(""); setStatus(""); setRole("");}}>Reset</button>}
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

"use client";

import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

export function ProfileDescription({ initial }: { initial: string }) {
  const [length, setLength] = useState(initial.length);
  return (
    <>
      <textarea className="op11About" name="description" defaultValue={initial}
        rows={5} maxLength={400} onChange={event => setLength(event.currentTarget.value.length)}
        placeholder="Describe your services and what customers can expect." />
      <span className="op11Counter">{length} / 400</span>
    </>
  );
}

export function SettingsSave({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn accent op11Save" disabled={pending} aria-busy={pending}>
      {pending ? "Saving…" : label}
    </button>
  );
}

function searchKey(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

export function ServiceBrowser({ branch, items, initialFilter = "all" }: {
  initialFilter?: "all" | "active" | "paused";
  branch: string;
  items: { id: string; name: string; active: boolean; editor: ReactNode }[];
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string>(initialFilter);
  const terms = searchKey(query).split(/\s+/).filter(Boolean);
  const matches = items.map(item =>
    (status === "all" || item.active === (status === "active")) &&
    terms.every(term => searchKey(item.name).includes(term))
  );
  const count = matches.filter(Boolean).length;
  return (
    <>
      <div className="w29Tools" role="search" aria-label={"Services at " + branch}>
        <input type="search" value={query} placeholder="Find a service"
          aria-label={"Search services at " + branch} onChange={e => setQuery(e.target.value)} />
        <select value={status} aria-label={"Availability at " + branch}
          onChange={e => setStatus(e.target.value)}>
          <option value="all">All services</option>
          <option value="active">Active</option>
          <option value="paused">Paused</option>
        </select>
      </div>
      {(query || status !== "all") && (
        <div className="w29Found">
          <span role="status">{count ? count + " of " + items.length + " shown" : "No matching services"}</span>
          <button type="button" onClick={() => { setQuery(""); setStatus("all"); }}>Clear filters</button>
        </div>
      )}
      <div className="dpServices w29List" data-single={count === 1}>
        {items.map((item, i) => (
          <div className="w29Row" key={item.id} hidden={!matches[i]}>{item.editor}</div>
        ))}
      </div>
    </>
  );
}

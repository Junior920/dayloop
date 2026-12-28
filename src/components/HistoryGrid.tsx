"use client";

import { Children, useRef, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import "./history-grid.css";

type Entry = { id: string; text: string; status: string; when: string; month: string };
const size = 8;
const date = new Intl.DateTimeFormat("en-GB", {
  month: "long", year: "numeric", timeZone: "Africa/Accra",
});

export default function HistoryGrid({ entries, children, kind }: {
  entries: Entry[];
  children: ReactNode;
  kind: "tickets" | "bookings";
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [month, setMonth] = useState("");
  const [day, setDay] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [oldest, setOldest] = useState(false);
  const [page, setPage] = useState(0);
  const results = useRef<HTMLParagraphElement>(null);
  const cards = Children.toArray(children);
  const grid = kind === "tickets" ? "dl-ticket-history" : "dlVisitGrid";
  if (!entries.length || entries.length !== cards.length) {
    return <div className={grid}>{children}</div>;
  }

  const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu,"")
    .toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
  const terms = normalize(search).split(/\s+/).filter(Boolean);
  const filtered = entries.map((entry, index) => ({ entry, index })).filter(({entry}) => {
    if (status && status !== entry.status) return false;
    if (month && month !== entry.month) return false;
    const time = Date.parse(entry.when);
    if (day && (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== day)) return false;
    const calendar = Number.isFinite(time) ? new Date(time).getUTCDate() + " " + date.format(time) : "";
    const text = normalize([entry.text, entry.status, calendar].join(" "));
    return terms.every(term => text.includes(term));
  }).sort((a, b) => {
    const left = Date.parse(a.entry.when);
    const right = Date.parse(b.entry.when);
    if (!Number.isFinite(left)) return Number.isFinite(right) ? 1 : a.index - b.index;
    if (!Number.isFinite(right)) return -1;
    return (oldest ? left - right : right - left) || a.index - b.index;
  });
  const months = [...new Set(entries.map(e => e.month).filter(m => /^\d{4}-(0[1-9]|1[0-2])$/.test(m)))].sort().reverse();
  const statuses = [...new Set(entries.map(e => e.status))].sort();
  const pages = Math.ceil(filtered.length / size);
  const current = Math.min(page, Math.max(0, pages - 1));
  const start = current * size;
  function change(next: number) {
    setPage(next);
    results.current?.focus({preventScroll:true});
    results.current?.scrollIntoView({block:"start"});
  }

  return (
    <div className="dhBrowser">
      <div className="d90History" role="search" aria-label={"Past " + kind}>
        <div className="d90Search">
        <label>
          <Search size={18} aria-hidden="true" />
          <input type="search" value={search} aria-label={"Search past " + kind}
            placeholder="Name, number, service or date"
            onChange={event => { setSearch(event.target.value); setPage(0); }} />
        </label>
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
            Filters{(status || month || day) ? " (" + [status, month, day].filter(Boolean).length + ")" : ""}
            <span aria-hidden="true">{expanded ? "−" : "+"}</span>
          </button>
        </div>
        {expanded && <div className="d90Options">
        <label>Status
        <select aria-label="Filter by status" value={status}
          onChange={event => { setStatus(event.target.value); setPage(0); }}>
          <option value="">All statuses</option>
          {statuses.map(value => <option key={value} value={value}>{value}</option>)}
        </select>
        </label>
        <label>Month
        <select aria-label="Filter by month" value={month}
          onChange={event => { setMonth(event.target.value); setDay(""); setPage(0); }}>
          <option value="">All months</option>
          {months.map(value => <option key={value} value={value}>
            {date.format(new Date(value + "-01T12:00:00Z"))}
          </option>)}
        </select>
        </label>
        <label>Exact date
          <input type="date" value={day} onChange={event => {
            setDay(event.target.value);
            setMonth("");
            setPage(0);
          }} />
        </label>
        </div>}
        {(search || status || month || day) && (
          <div className="d90Applied">
            <span>{[status, month ? date.format(new Date(month + "-01T12:00:00Z")) : "", day].filter(Boolean).join(" · ")}</span>
            <button type="button" onClick={() => { setSearch(""); setStatus(""); setMonth(""); setDay(""); setPage(0); }}>Clear filters</button>
          </div>
        )}
      </div>
      <div className="v25ResultRow">
      <p className="dhResults" role="status" ref={results} tabIndex={-1}>
        {filtered.length ? "Showing " + (start + 1) + "–" + Math.min(start + size, filtered.length) +
          " of " + filtered.length : "No matching " + kind + ". Try resetting the filters."}
      </p>
      <select className="v25Sort" aria-label={"Sort past " + kind} value={oldest ? "old" : "new"}
        onChange={event => { setOldest(event.target.value === "old"); setPage(0); }}>
        <option value="new">Newest first</option>
        <option value="old">Oldest first</option>
      </select>
      </div>
      <div className={grid}>
        {filtered.slice(start, start + size).map(({index}) => cards[index])}
      </div>
      {pages > 1 && (
        <nav className="dhPager" aria-label={"Past " + kind + " pages"}>
          <button type="button" disabled={!current} onClick={() => change(current - 1)}>Previous</button>
          <span>{current + 1} / {pages}</span>
          <button type="button" disabled={current + 1 >= pages} onClick={() => change(current + 1)}>Next</button>
        </nav>
      )}
    </div>
  );
}

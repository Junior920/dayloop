"use client";

import { Children, useRef, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import "./history-grid.css";

type Entry = { id: string; text: string; status: string; month: string };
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
  const [page, setPage] = useState(0);
  const results = useRef<HTMLParagraphElement>(null);
  const cards = Children.toArray(children);
  const grid = kind === "tickets" ? "dl-ticket-history" : "dlVisitGrid";
  if (!entries.length || entries.length !== cards.length) {
    return <div className={grid}>{children}</div>;
  }

  const terms = search.trim().toLowerCase().split(/\s+/);
  const filtered = entries.map((entry, index) => ({ entry, index })).filter(({entry}) => {
    if (status && status !== entry.status) return false;
    if (month && month !== entry.month) return false;
    const text = entry.text.toLowerCase();
    return terms.every(term => text.includes(term));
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
      <div className="dhFilters" role="search" aria-label={"Past " + kind}>
        <label>
          <Search size={18} aria-hidden="true" />
          <input type="search" value={search} aria-label={"Search past " + kind}
            placeholder="Number, name or service"
            onChange={event => { setSearch(event.target.value); setPage(0); }} />
        </label>
        <select aria-label="Filter by status" value={status}
          onChange={event => { setStatus(event.target.value); setPage(0); }}>
          <option value="">All statuses</option>
          {statuses.map(value => <option key={value} value={value}>{value}</option>)}
        </select>
        <select aria-label="Filter by month" value={month}
          onChange={event => { setMonth(event.target.value); setPage(0); }}>
          <option value="">All months</option>
          {months.map(value => <option key={value} value={value}>
            {date.format(new Date(value + "-01T12:00:00Z"))}
          </option>)}
        </select>
        {(search || month || status) && <button type="button"
          onClick={() => { setSearch(""); setStatus(""); setMonth(""); setPage(0); }}>Clear filters</button>}
      </div>
      <p className="dhResults" role="status" ref={results} tabIndex={-1}>
        {filtered.length ? "Showing " + (start + 1) + "–" + Math.min(start + size, filtered.length) +
          " of " + filtered.length : "No matching " + kind + ". Try resetting the filters."}
      </p>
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

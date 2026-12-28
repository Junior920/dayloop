"use client";

import "./visits-v95.css";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  CheckCircle2,
  LoaderCircle,
} from "lucide-react";
import { loadSlots, type Slot } from "@/app/slots";

// GHANA TIME FORMAT

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Accra",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const dateLabel = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Accra",
  weekday: "short",
  day: "numeric",
  month: "short",
});

export default function TimePicker({
  service,
  worker,
  name,
  trail = "",
}: {
  trail?: string;
  service: string;
  worker: string;
  name: string;
}) {
  // GENERATE APPOINTMENT DATES

  const [days] = useState(() =>
    Array.from({ length: 31 }, (_, i) =>
      new Date(Date.now() + i * 86400000).toISOString().slice(0, 10),
    ),
  );

  const [day, setDay] = useState("");
  const [draft, setDraft] = useState("");
  const preview = useRef<HTMLDivElement>(null);

  const [state, setState] = useState("idle");

  const [slots, setSlots] = useState<Slot[]>([]);

  const [choice, setChoice] = useState<Slot | null>(null);

  const [checkedAt, setCheckedAt] = useState(0);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!checkedAt) return;
    const sync = () => setNow(Date.now());
    const timer = window.setInterval(sync, 15000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [checkedAt]);
  const minutesAgo = Math.floor((now - checkedAt) / 60000);
  const expired = choice && Date.parse(choice.starts_at) <= now;

  const [period, setPeriod] = useState("");
  const request = useRef(0);
  const strip = useRef<HTMLDivElement>(null);
  const nextDay = days[days.indexOf(day) + 1];

  function jump(date: string) {
    const index = days.indexOf(date);
    if (index < 0) return;
    strip.current?.children[index]?.scrollIntoView({ block: "nearest", inline: "center" });
    void check(date);
  }
  const groups = ["Morning", "Afternoon", "Evening"].map((label, index) => ({
    label,
    times: slots.filter((slot) => {
      const hour = new Date(slot.starts_at).getUTCHours();
      return (hour < 12 ? 0 : hour < 17 ? 1 : 2) === index;
    }),
  })).filter((group) => group.times.length > 0);
  const current = groups.find((group) => group.label === period) ?? groups[0];

  // Ignore stale results when a customer changes days quickly.

  async function check(date: string) {
    if (state === "loading" && date === day) return;
    const id = ++request.current;
    setDay(date);
    setDraft(date);
    setPeriod("");

    setChoice(null);

    setSlots([]);
    setCheckedAt(0);

    setState("loading");

    try {
      const result = await loadSlots(service, worker, date);
      if (id !== request.current) return;

      if (typeof result === "string") {
        setState(result);
        return;
      }

      const checked = Date.now();
      setNow(checked);
      setCheckedAt(checked);
      const sorted = [...result].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
      setSlots(sorted);
      if (choice && day === date) {
        const same = sorted.find(slot => slot.starts_at === choice.starts_at && slot.ends_at === choice.ends_at &&
          Date.parse(slot.starts_at) > checked);
        if (same) {
          setChoice(same);
          const hour = new Date(same.starts_at).getUTCHours();
          setPeriod(hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening");
        }
      }

      setState(result.length ? "ready" : "empty");
    } catch {
      if (id === request.current) setState("error");
    }
  }


  return (
    <section className="dvTime">
      
      <div className="dvDateControls">
        <div>
          <h2>Choose a date</h2>
          <p className="dvHint">
            Times in GMT
          </p>
        </div>

        <div className="dvDateArrows">
          {[-1, 1].map((direction) => (
            <button
              key={direction}
              type="button"
              aria-label={
                direction === -1
                  ? "Show earlier dates"
                  : "Show later dates"
              }
              onClick={(event) => {
                const strip = event.currentTarget
                  .closest(".dvTime")
                  ?.querySelector(".dvDays");

                if (!strip) return;

                strip.scrollBy({
                  left: direction * strip.clientWidth * 0.8,
                  behavior: window.matchMedia(
                    "(prefers-reduced-motion: reduce)"
                  ).matches ? "instant" : "smooth",
                });
              }}
            >
              {direction === -1 ? "\u2190" : "\u2192"}
            </button>
          ))}
        </div>
      </div>

      <div className="v49Date">
        <label>
          Jump to date
          <input type="date" min={days[0]} max={days[days.length - 1]} value={draft}
            onBlur={() => { if (!days.includes(draft)) setDraft(day); }}
            onChange={event => {
              const value = event.currentTarget.value;
              setDraft(value);
              if (value !== day) jump(value);
            }} />
        </label>
        <button type="button" disabled={day === days[0]} onClick={() => jump(days[0])}>Today</button>
        <button type="button" disabled={day === days[1]} onClick={() => jump(days[1])}>Tomorrow</button>
      </div>
      <div className="dvDays" ref={strip}>
        {days.map((date, index) => {
          const value = new Date(date);

          return (
            <button
              type="button"
              key={date}
              aria-busy={state === "loading" && date === day}
              aria-pressed={date === day}
              aria-label={dateLabel.format(value)}
              className="dvDay"
              onClick={(event) => {
                event.currentTarget.scrollIntoView({ block: "nearest", inline: "center" });
                void check(date);
              }}
            >
              <span>
                {index === 0
                  ? "Today"
                  : value.toLocaleDateString("en-GB", {
                      weekday: "short",
                      timeZone: "Africa/Accra",
                    })}
              </span>

              <strong>{value.getUTCDate()}</strong>

              <span>
                {value.toLocaleDateString("en-GB", {
                  month: "short",
                  timeZone: "Africa/Accra",
                })}
              </span>
            </button>
          );
        })}
      </div>

      {checkedAt > 0 && (
        <div className="d95Check">
          <span>{minutesAgo < 1 ? "Checked just now" : minutesAgo + " min since last check"}</span>
          <button type="button" onClick={() => check(day)}>Refresh times</button>
        </div>
      )}
      <div role="status" className="dvMessage">
        {state === "loading" && (
          <div className="dvLoading">
            <LoaderCircle size={19} />
            Checking available times…
          </div>
        )}

        {state === "empty" && (
          <div className="dvRetry">
            <span>No openings on {dateLabel.format(new Date(day))}. Try another day or worker.</span>
            {nextDay && <button type="button" onClick={() => jump(nextDay)}>
              Try {dateLabel.format(new Date(nextDay))}
            </button>}
          </div>
        )}

        {state === "error" && (
          <div className="dvRetry">
            <span>Could not load times for this day.</span>
            <button type="button" onClick={() => check(day)}>Try again</button>
          </div>
        )}

        {state === "signin" && (
          <a href="/sign-in" className="underline">
            Sign in to see available times
          </a>
        )}
      </div>

      {current && (
        <>
          <div className="dvTimeHeading">
            <h2>Choose a time</h2>
            <span role="status">{dateLabel.format(new Date(day))} · {slots.length} {slots.length === 1 ? "time" : "times"}</span>
          </div>
          {slots.length > 1 && Date.parse(slots[0].starts_at) > now && !choice && (
            <button className="v49First" type="button" aria-pressed={choice === slots[0]} onClick={() => {
              setPeriod(groups[0].label);
              setChoice(slots[0]);
              requestAnimationFrame(() => {
                preview.current?.focus({ preventScroll: true });
                preview.current?.scrollIntoView({ block: "nearest" });
              });
            }}>
              Select earliest time · {clock.format(new Date(slots[0].starts_at))} GMT
            </button>
          )}
          {groups.length > 1 && (
            <div className="dvFilters" role="group" aria-label="Time of day">
              {groups.map((group) => (
                <button
                  key={group.label}
                  type="button"
                  aria-pressed={current.label === group.label}
                  onClick={() => {
                    if (group.label !== current.label) {
                      setPeriod(group.label);
                      setChoice(null);
                    }
                  }}
                >
                  {group.label}
                  <span>{group.times.length}</span>
                </button>
              ))}
            </div>
          )}
          <div className="dvPeriod">
            <div className="dvSlots" role="group" aria-label={current.label + " in GMT"}>
              {current.times.map((slot) => (
                <button
                  key={slot.starts_at}
                  type="button"
                  disabled={Date.parse(slot.starts_at) <= now}
                  aria-pressed={choice === slot}
                  onClick={() => setChoice(slot)}
                >
                  {clock.format(new Date(slot.starts_at))}
                </button>
              ))}
            </div>
          </div>
          {!choice && <p className="dvHint">Choose a time to review your visit. Nothing is reserved yet.</p>}
        </>
      )}

      {expired && <p role="alert" className="d95Empty">That time has passed. Refresh times or choose a later slot.</p>}
      {choice && !expired && (
        <div className="dvPreview" role="status" ref={preview} tabIndex={-1}>
          <div className="dvPreviewTitle">
            <CheckCircle2 size={21} />
            Selected time
          </div>

          <strong>{name}</strong>

          <div>
            <CalendarDays size={17} />
            {dateLabel.format(new Date(day))}
          </div>

          <div>
            <Clock3 size={17} />
            {clock.format(new Date(choice.starts_at))}
            {" – "}
            {clock.format(new Date(choice.ends_at))} GMT
          </div>

          <p className="dvHint">
            Review your details and confirm on the next screen to reserve this time.
          </p>

          <a
            className="dvPrimary"
            onClick={event => {
              if (Date.parse(choice.starts_at) <= Date.now()) {
                event.preventDefault();
                setNow(Date.now());
              }
            }}
            href={
              "/bookings?" +
              new URLSearchParams({
                service,
                worker,
                trail,
                start: choice.starts_at,
                end: choice.ends_at,
              })
            }
          >
            Review appointment
            <ArrowRight size={19} />
          </a>
        </div>
      )}
    </section>
  );
}

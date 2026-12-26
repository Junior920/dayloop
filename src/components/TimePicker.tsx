"use client";

import { useRef, useState } from "react";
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
}: {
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

  const [state, setState] = useState("idle");

  const [slots, setSlots] = useState<Slot[]>([]);

  const [choice, setChoice] = useState<Slot | null>(null);

  const [period, setPeriod] = useState("");
  const request = useRef(0);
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
    setPeriod("");

    setChoice(null);

    setSlots([]);

    setState("loading");

    try {
      const result = await loadSlots(service, worker, date);
      if (id !== request.current) return;

      if (typeof result === "string") {
        setState(result);
        return;
      }

      setSlots(result);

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

      <div className="dvDays">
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

      <div role="status" className="dvMessage">
        {state === "loading" && (
          <div className="dvLoading">
            <LoaderCircle size={19} />
            Checking available times…
          </div>
        )}

        {state === "empty" && (
          <p>No available times. Try another date or worker.</p>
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

      {choice && (
        <div className="dvPreview" role="status">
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
            {clock.format(new Date(choice.ends_at))}
          </div>

          <p className="dvHint">
            Your time is reserved only after you confirm on the next screen.
          </p>

          <a
            className="dvPrimary"
            href={
              "/bookings?" +
              new URLSearchParams({
                service,
                worker,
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

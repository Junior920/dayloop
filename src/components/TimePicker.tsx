"use client";

import { useState } from "react";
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

// SELECTED AND UNSELECTED BUTTON STYLES

function style(active: boolean) {
  return (
    "shrink-0 rounded-xl border px-4 py-3 text-sm font-bold motion-safe:transition-colors " +
    (active
      ? "border-[#a83d13] bg-[#a83d13] text-white"
      : "border-stone-400/50 hover:border-[var(--accent)]")
  );
}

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

  // CHECK AVAILABLE APPOINTMENT TIMES

  async function check(date: string) {
    setDay(date);

    setChoice(null);

    setSlots([]);

    setState("loading");

    try {
      const result = await loadSlots(service, worker, date);

      if (typeof result === "string") {
        setState(result);
        return;
      }

      setSlots(result);

      setState(result.length ? "ready" : "empty");
    } catch {
      setState("error");
    }
  }

  return (
    <section
      className="
        grid min-w-0 gap-3
        border-t border-stone-400/30
        pt-5
      "
    >
      {/* DATE SELECTION */}

      <strong className="text-xl">Choose a date</strong>

      <p className="text-sm">Ghana time · Scroll for more dates</p>

      <div
        className="
          flex min-w-0 gap-2
          overflow-x-auto p-1 pb-3
        "
      >
        {days.map((date) => (
          <button
            type="button"
            key={date}
            disabled={state === "loading"}
            aria-pressed={date === day}
            className={style(date === day)}
            onClick={() => check(date)}
          >
            {dateLabel.format(new Date(date))}
          </button>
        ))}
      </div>

      {/* AVAILABILITY MESSAGES */}

      <div role="status">
        {state === "loading" && "Checking availability…"}

        {state === "empty" && "No times available. Try another day or worker."}

        {state === "error" && "Couldn’t load times. Select a date to retry."}

        {state === "signin" && (
          <a className="underline" href="/sign-in">
            Sign in to see available times
          </a>
        )}
      </div>

      {/* MORNING, AFTERNOON AND EVENING */}

      {["Morning", "Afternoon", "Evening"].map((label, i) => {
        const group = slots.filter((slot) => {
          const hour = new Date(slot.starts_at).getUTCHours();

          return (hour < 12 ? 0 : hour < 17 ? 1 : 2) === i;
        });

        return (
          group.length > 0 && (
            <div key={label}>
              <strong>{label}</strong>

              <div
                className="
                    mt-2 flex flex-wrap gap-2
                  "
              >
                {group.map((slot) => (
                  <button
                    key={slot.starts_at}
                    type="button"
                    aria-pressed={choice === slot}
                    className={style(choice === slot)}
                    onClick={() => setChoice(slot)}
                  >
                    {clock.format(new Date(slot.starts_at))}
                  </button>
                ))}
              </div>
            </div>
          )
        );
      })}

      {/* APPOINTMENT PREVIEW */}

      {choice && (
        <div
          role="status"
          className="
            rounded-2xl
            bg-[var(--soft)]
            p-4
          "
        >
          <strong>
            {name}
            {" · "}
            {dateLabel.format(new Date(day))}
          </strong>

          <div>
            {clock.format(new Date(choice.starts_at))}
            {" – "}
            {clock.format(new Date(choice.ends_at))}
          </div>

          <a
            className="btn accent mt-3"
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
          </a>
        </div>
      )}
    </section>
  );
}

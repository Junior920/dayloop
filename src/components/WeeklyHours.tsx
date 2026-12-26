"use client";

import { useState } from "react";

const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const fields = ["Start", "Finish", "Break start", "Break end"];

type Hours = {
  weekday: number;
  opens: string | null;
  closes: string | null;
  pause_from: string | null;
  pause_to: string | null;
};

export default function WeeklyHours({
  initial,
  save,
}: {
  initial: Hours[];
  save: (form: FormData) => Promise<boolean>;
}) {
  const [week, setWeek] = useState(() =>
    days.map((_, i) => {
      const row = initial.find((h) => h.weekday === i + 1);

      return {
        on: !!row?.opens,

        times: [
          row?.opens ?? "08:00",
          row?.closes ?? "18:00",
          row?.pause_from ?? "",
          row?.pause_to ?? "",
        ].map((time) => time.slice(0, 5)),
      };
    }),
  );

  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const [baseline, setBaseline] = useState(week);
  const [undo, setUndo] = useState<typeof week | null>(null);
  const dirty = week.some((day, i) => day.on !== baseline[i].on ||
    (day.on && day.times.some((time, j) => time !== baseline[i].times[j])));
  const working = week.filter(day => day.on).length;

  function copyHours(index: number) {
    const source = week[index];
    setUndo(week);
    setWeek(week.map((day, i) =>
      i === index || !day.on ? day : { ...day, times: [...source.times] },
    ));
    setMessage("Copied " + days[index] + " to the other working days. Review before saving.");
  }

  function restoreHours() {
    setWeek(baseline);
    setUndo(null);
    setMessage("Unsaved edits discarded.");
  }

  function change(i: number, field: number, value: string) {
    setUndo(null);
    setMessage("");

    setWeek(
      week.map((day, n) =>
        n !== i
          ? day
          : field === -1
            ? {
                ...day,
                on: !day.on,
              }
            : {
                ...day,
                times: day.times.map((time, j) => (j === field ? value : time)),
              },
      ),
    );
  }

  async function submit(form: FormData) {
    for (const [i, day] of week.entries()) {
      if (!day.on) continue;

      const [start, finish, breakStart, breakEnd] = day.times;

      if (!start || !finish || start >= finish) {
        return setMessage(days[i] + " needs a start before finish.");
      }

      if (
        (breakStart || breakEnd) &&
        !(
          breakStart &&
          breakEnd &&
          start < breakStart &&
          breakStart < breakEnd &&
          breakEnd < finish
        )
      ) {
        return setMessage(
          days[i] + " needs both break times inside the shift, in order.",
        );
      }
    }

    setBusy(true);

    try {
      const saved = await save(form);

      if (saved) {
        setBaseline(week);
        setUndo(null);
        window.dispatchEvent(new Event("dayloop-hours"));
      }

      setMessage(
        saved
          ? "Weekly hours saved."
          : "Couldn’t save. Check the times and retry.",
      );
    } catch {
      setMessage("Connection failed. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="dwHours border-t border-stone-400/30 pt-4">
      <summary className="cursor-pointer font-bold">
        Weekly working hours
        <span className="dwCount">{working} of 7 days</span>
        {dirty && <span className="dwUnsaved">Unsaved</span>}
      </summary>

      <p className="dwNote">
        Times in GMT. Unchecked days stay off. Leave both break times blank for no break.
      </p>

      <form
        onSubmit={(event) => {
          event.preventDefault();

          if (busy) return;

          void submit(new FormData(event.currentTarget));
        }}
      >
        <fieldset disabled={busy} className="min-w-0">
          {week.map((day, i) => (
            <div
              key={i}
              data-on={day.on}
              className="dwDay
                border-t
                border-stone-400/30
                py-3
              "
            >
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  name={"on" + i}
                  checked={day.on}
                  onChange={() => change(i, -1, "")}
                />

                {days[i]}
                <span>{day.on ? "Working" : "Off"}</span>
              </label>

              {day.on && (
                <div
                  className="
                    mt-3 grid grid-cols-2
                    gap-3 lg:grid-cols-4
                  "
                >
                  {fields.map((field, j) => (
                    <label key={j} className="min-w-0 text-sm">
                      {field}

                      <input
                        type="time"
                        name={i + "-" + j}
                        value={day.times[j]}
                        required={j < 2}
                        aria-label={days[i] + " " + field}
                        className="
                          mt-1 w-full min-w-0
                          rounded-xl border
                          border-stone-400
                          p-2
                        "
                        onChange={(event) => change(i, j, event.target.value)}
                      />
                    </label>
                  ))}
                  {working > 1 && (
                    <button
                      className="dwCopy"
                      type="button"
                      onClick={() => copyHours(i)}
                      aria-label={"Copy " + days[i] + " hours and break to all other working days"}
                    >
                      Copy to other working days
                    </button>
                  )}
                  {undo && undo[i] === day && (
                    <button type="button" className="dwReset" onClick={() => {
                      setWeek(undo);
                      setUndo(null);
                      setMessage("Copy undone.");
                    }}>Undo copy</button>
                  )}
                </div>
              )}
            </div>
          ))}

          <div className="dwActions">
            <button className="btn accent" type="submit">
              {busy ? "Saving…" : "Save weekly hours"}
            </button>
            {dirty && (
              <button type="button" className="dwReset" onClick={restoreHours}>
                Discard edits
              </button>
            )}
          </div>
        </fieldset>

        <p role="status" className="mt-2">
          {message}
        </p>
      </form>
    </details>
  );
}

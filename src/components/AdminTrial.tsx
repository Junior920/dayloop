"use client";

import { useActionState, useState } from "react";

type Props = {
  name: string;
  end: string;
  extendAction: (previous: string, form: FormData) => Promise<string>;
};

const date = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Accra",
});

export default function AdminTrial({ name, end, extendAction }: Props) {
  const [days, setDays] = useState("7");

  const [message, action, busy] = useActionState(extendAction, "");

  const number = Number(days);

  const valid = Number.isInteger(number) && number >= 1 && number <= 90;

  const newEnd = valid ? new Date(Date.parse(end) + number * 86400000) : null;

  return (
    <details className="mt-5">
      <summary
        className="
          cursor-pointer
          font-semibold
          text-[#b94718]
        "
      >
        Extend free trial
      </summary>

      <form
        action={action}
        className="
          mt-4 grid gap-4
          rounded-xl border
          border-stone-400/30 p-5
        "
      >
        <strong>{name}</strong>

        <p className="text-sm">Current expiry · {date.format(new Date(end))}</p>

        <label className="grid gap-2">
          Additional days
          <input
            type="number"
            name="days"
            min={1}
            max={90}
            required
            value={days}
            onChange={(event) => setDays(event.target.value)}
            className="
              rounded-xl border
              border-stone-400/50
              bg-transparent p-3
            "
          />
        </label>

        {newEnd && (
          <p className="text-sm font-semibold">
            New expiry · {date.format(newEnd)}
            {" · Ghana time"}
          </p>
        )}

        <label className="grid gap-2">
          Reason for extension
          <textarea
            name="reason"
            required
            minLength={5}
            maxLength={500}
            rows={3}
            placeholder="Explain why this trial is being extended"
            className="
              rounded-xl border
              border-stone-400/50
              bg-transparent p-3
            "
          />
        </label>

        <label className="flex items-start gap-3">
          <input type="checkbox" name="confirm" required className="mt-1" />

          <span className="text-sm">
            I confirm this extension and understand that it will be recorded.
          </span>
        </label>

        <button
          type="submit"
          className="btn accent"
          disabled={busy || !valid || message === "Trial extended."}
        >
          {busy ? "Extending…" : "Confirm extension"}
        </button>

        <p role="status" className="text-sm font-semibold">
          {message}
        </p>
      </form>
    </details>
  );
}

"use client";

import { useActionState, useState } from "react";

export default function AdminComplimentary({
  name,
  grantAction,
}: {
  name: string;
  grantAction: (previous: string, form: FormData) => Promise<string>;
}) {
  const [message, action, pending] = useActionState(grantAction, "");

  const [days, setDays] = useState("30");

  const [confirmed, setConfirmed] = useState(false);

  const number = Number(days);

  const valid = Number.isInteger(number) && number >= 1 && number <= 90;

  return (
    <details className="mt-5 border-t border-stone-400/30 pt-5">
      <summary className="cursor-pointer font-semibold text-[#b54719]">
        Grant complimentary subscription
      </summary>

      <form
        action={action}
        className="mt-5 rounded-2xl border border-stone-400/30 p-5"
      >
        <strong>{name}</strong>

        <p className="mt-3 text-sm">
          Access starts immediately. No payment will be collected or recorded.
        </p>

        <label className="mt-5 block">
          Subscription plan
          <select
            name="plan"
            required
            defaultValue=""
            className="mt-2 block w-full rounded-xl border border-stone-400 p-3"
          >
            <option value="" disabled>
              Select a plan
            </option>

            <option value="starter">Starter</option>

            <option value="standard">Standard</option>

            <option value="professional">Professional</option>
          </select>
        </label>

        <label className="mt-5 block">
          Number of free days
          <input
            type="number"
            name="days"
            min={1}
            max={90}
            required
            value={days}
            onChange={(event) => setDays(event.target.value)}
            className="mt-2 block w-full rounded-xl border border-stone-400 p-3"
          />
        </label>

        {valid && (
          <p className="mt-3 text-sm">
            Free access for {number} {number === 1 ? "day" : "days"}. Access
            expires automatically.
          </p>
        )}

        <label className="mt-5 block">
          Reason for complimentary access
          <textarea
            name="reason"
            required
            minLength={5}
            maxLength={500}
            rows={4}
            placeholder="Partnership, promotion or customer compensation"
            className="mt-2 block w-full rounded-xl border border-stone-400 p-3"
          />
        </label>

        <label className="mt-5 flex items-start gap-3">
          <input
            type="checkbox"
            name="confirm"
            required
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
            className="mt-1"
          />

          <span className="text-sm">
            I confirm this complimentary grant and understand that it will be
            recorded.
          </span>
        </label>

        <button
          type="submit"
          disabled={
            pending ||
            !valid ||
            !confirmed ||
            message === "Complimentary access granted."
          }
          className="btn accent mt-5 disabled:opacity-50"
        >
          {pending ? "Granting..." : "Grant free access"}
        </button>

        <p role="status" className="mt-4 font-semibold">
          {message}
        </p>
      </form>
    </details>
  );
}

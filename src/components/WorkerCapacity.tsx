"use client";

import { useState } from "react";

// WORKER CAPACITY SETTINGS

export type Capacity = {
  max_customers: number;
  allow_batch_calls: boolean;
  allow_parallel: boolean;
  allow_processing: boolean;
};

export default function WorkerCapacity({
  initial,
}: {
  initial?: Capacity | null;
}) {
  const [limit, setLimit] = useState(initial?.max_customers ?? 1);

  return (
    <fieldset
      className="
        grid min-w-0 gap-3
        rounded-2xl
        border border-current/20
        p-4 lg:col-span-2
      "
    >
      <legend className="px-2 font-bold">Customer capacity</legend>

      {/* MAXIMUM ACTIVE CUSTOMERS */}

      <label>
        Maximum active customers
        <select
          name="max_customers"
          className="
            mt-2 w-full rounded-xl
            border border-stone-400
            bg-transparent p-3
          "
          value={limit}
          onChange={(event) => setLimit(Number(event.target.value))}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <option value={n} key={n}>
              {n} {n === 1 ? "customer" : "customers"}
            </option>
          ))}
        </select>
      </label>

      <p className="text-sm">
        Includes customers called, being served or waiting for a treatment to
        finish.
      </p>

      {/* PROCESSING TIMERS */}

      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          name="allow_processing"
          defaultChecked={initial?.allow_processing}
        />
        Use processing timers
      </label>

      {/* MULTIPLE CUSTOMER SETTINGS */}

      {limit > 1 && (
        <>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              name="allow_batch_calls"
              defaultChecked={initial?.allow_batch_calls}
            />
            Call several customers at once
          </label>

          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              name="allow_parallel"
              defaultChecked={initial?.allow_parallel}
            />
            Allow simultaneous hands-on services
          </label>
        </>
      )}

      <p className="text-sm">
        These settings apply to live queue tickets in Worker mode.
      </p>
    </fieldset>
  );
}

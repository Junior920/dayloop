"use client";

import { useRef, useState } from "react";

export default function FamilyNames({
  price,
}: Readonly<{
  price: number;
}>) {
  const [ids, setIds] = useState([1]);

  const next = useRef(2);

  // ADD ANOTHER CUSTOMER

  function add() {
    const id = next.current++;

    setIds((previous) => [...previous, id]);
  }

  return (
    <fieldset className="grid min-w-0 gap-3">
      <legend className="mb-2 font-bold">Who needs a ticket?</legend>

      {ids.map((id, index) => (
        <div key={id} className="flex items-end gap-2">
          <label className="min-w-0 flex-1">
            Person {index + 1}
            <input
              name="name"
              required
              minLength={2}
              maxLength={80}
              autoComplete="off"
              placeholder="Name or nickname"
              className="
                mt-1 w-full
                rounded-xl border
                border-stone-400
                bg-transparent p-3
              "
            />
          </label>

          {index > 0 && (
            <button
              type="button"
              className="p-2 underline"
              aria-label={"Remove person " + (index + 1)}
              onClick={() =>
                setIds((previous) => previous.filter((value) => value !== id))
              }
            >
              Remove
            </button>
          )}
        </div>
      ))}

      {/* ADD CUSTOMER BUTTON */}

      <button
        type="button"
        onClick={add}
        className="
          justify-self-start py-2
          font-bold text-[var(--accent)]
        "
      >
        + Add another person
      </button>

      {/* AUTOMATIC PRICE CALCULATION */}

      <output>
        {ids.length} × GH₵
        {(price / 100).toFixed(2)}
        {" = GH₵"}
        {((price * ids.length) / 100).toFixed(2)}
      </output>
    </fieldset>
  );
}

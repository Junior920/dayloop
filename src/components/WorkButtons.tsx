"use client";

import { useActionState } from "react";

type Props = {
  save: (previous: string, form: FormData) => Promise<string>;

  buttons: string[][];

  minutes?: boolean;
};

export default function WorkButtons({ save, buttons, minutes }: Props) {
  const [message, submit, pending] = useActionState(save, "");

  if (!buttons.length) {
    return null;
  }

  return (
    <form
      action={submit}
      className="
        flex flex-wrap
        items-center gap-2
      "
    >
      {/* PROCESSING DURATION */}

      {minutes && (
        <label>
          Minutes{" "}
          <input
            type="number"
            name="minutes"
            required
            min={1}
            max={180}
            defaultValue={15}
            className="
              w-20 rounded-lg
              border bg-transparent p-2
            "
          />
        </label>
      )}

      {/* WORKER ACTION BUTTONS */}

      {buttons.map(([step, label]) => (
        <button
          key={step}
          name="step"
          value={step}
          disabled={pending}
          formNoValidate={step === "resume"}
          onClick={(event) => {
            if (
              step === "missed" &&
              !window.confirm("Mark this customer as missed?")
            ) {
              event.preventDefault();
            }
          }}
          className={step === "missed" ? "btn outline" : "btn accent"}
        >
          {label}
        </button>
      ))}

      {/* ACTION FEEDBACK */}

      <span role="status" className="text-sm">
        {pending ? "Saving…" : message}
      </span>
    </form>
  );
}

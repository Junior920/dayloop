"use client";

import { useActionState } from "react";

export default function TestAccess({
  previewAction,
}: {
  previewAction: (previous: string, form: FormData) => Promise<string>;
}) {
  const [message, action, busy] = useActionState(previewAction, "");

  return (
    <section className="my-6 border-t border-stone-400/30 pt-5">
      <h3 className="text-lg font-bold">Test subscription simulator</h3>

      <p className="text-sm">
        Uses recorded test payments only. Your real plan stays unchanged.
      </p>

      <form
        action={action}
        className="
          my-3 flex flex-wrap
          items-end gap-3
        "
      >
        <label>
          Preview date · Ghana time
          <input
            className="block rounded-xl border p-2"
            name="day"
            type="date"
          />
        </label>

        <button disabled={busy} className="btn">
          {busy ? "Checking…" : "Preview access"}
        </button>
      </form>

      <p className="text-sm">Leave blank for now. Selected dates use noon.</p>

      <p role="status" className="mt-2 font-semibold">
        {message}
      </p>
    </section>
  );
}

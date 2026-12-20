"use client";

import { useEffect, useState } from "react";
import { alertOptions } from "@/app/push";

type Options = {
  progress: boolean;
  reminders: boolean;
};

export default function AlertOptions() {
  const [prefs, setPrefs] = useState<Options | null>(null);

  const [busy, setBusy] = useState(false);

  const [status, setStatus] = useState("Loading preferences…");

  // LOAD SAVED PREFERENCES

  useEffect(() => {
    let active = true;

    alertOptions()
      .catch(() => null)
      .then((value) => {
        if (!active) return;

        setPrefs(value);

        setStatus(value ? "" : "Could not load preferences. Refresh to retry.");
      });

    return () => {
      active = false;
    };
  }, []);

  // SAVE PREFERENCES

  async function change(key: keyof Options) {
    if (!prefs || busy) return;

    setBusy(true);
    setStatus("Saving…");

    const value = await alertOptions({
      ...prefs,
      [key]: !prefs[key],
    }).catch(() => null);

    if (value) setPrefs(value);

    setStatus(value ? "Saved." : "Could not save. Refresh to check.");

    setBusy(false);
  }

  return (
    <fieldset disabled={busy} className="my-4 grid gap-3">
      <legend className="font-bold">Push alerts on all your devices</legend>

      <p className="text-sm">Your Dayloop inbox still receives every update.</p>

      {prefs && (
        <>
          <label>
            <input
              type="checkbox"
              checked={prefs.progress}
              onChange={() => change("progress")}
            />{" "}
            Queue progress
          </label>

          <label>
            <input
              type="checkbox"
              checked={prefs.reminders}
              onChange={() => change("reminders")}
            />{" "}
            Appointment reminders
          </label>
        </>
      )}

      <p className="text-sm" role="status">
        {status}
      </p>
    </fieldset>
  );
}

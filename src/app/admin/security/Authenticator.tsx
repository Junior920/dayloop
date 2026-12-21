"use client";

import { useState } from "react";

type Result = {
  error?: string;
  factorId?: string;
  qr?: string;
  done?: boolean;
};

export default function Authenticator({
  backup = false,
  enrolled,
  choices,
  submitAction,
}: {
  backup?: boolean;
  enrolled: boolean;

  choices: {
    id: string;
    label: string;
  }[];

  submitAction: (form: FormData) => Promise<Result>;
}) {
  const [setup, setSetup] = useState<Result>({});

  const [message, setMessage] = useState("");

  const [busy, setBusy] = useState(false);

  // PROCESS AUTHENTICATOR REQUEST

  async function send(form: FormData) {
    setBusy(true);

    setMessage("");

    try {
      const result = await submitAction(form);

      if (result.done) {
        setSetup({});

        window.location.replace("/admin/security");
      } else if (result.qr) {
        setSetup(result);
      } else {
        setMessage(result.error || "Please retry.");
      }
    } catch {
      setMessage("Request interrupted. Reload to check your status.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {/* INITIAL AUTHENTICATOR SETUP */}

      {!enrolled && !setup.qr && (
        <form action={send} className="grid gap-4">
          <div
            className="
              rounded-xl
              border border-stone-400/30
              p-4
            "
          >
            <strong>{backup ? "Backup authenticator" : "Two-factor authentication"}</strong>

            <p className="mt-3 text-sm leading-6">
              {backup
                ? "Scan the new QR code on a second trusted device. Keep your original authenticator."
                : "Link your authenticator app to Dayloop."}
            </p>

            <p className="mt-3 text-sm leading-6">
              Completing setup signs out other sessions on this account.
            </p>
          </div>

          <input type="hidden" name="action" value={backup ? "backup" : "start"} />

          <button className="btn accent" disabled={busy}>
            {choices.length ? "Create a new QR code" : backup ? "Add backup authenticator" : "Set up authenticator"}
          </button>
        </form>
      )}

      {/* PRIVATE AUTHENTICATOR QR CODE */}

      {setup.qr && (
        <>
          <p className="text-sm leading-6">
            Open your authenticator app, select Add account and scan the QR code
            below.
          </p>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={setup.qr}
            alt="Private Dayloop setup QR code"
            width={240}
            height={240}
            className="
              mx-auto max-w-full
              rounded-xl bg-white p-3
            "
          />

          <p
            className="
              rounded-xl
              border border-amber-500/30
              bg-amber-500/5
              p-4 text-sm
            "
          >
            Keep this QR code private. Anyone with a copy could generate your
            authentication codes.
          </p>
        </>
      )}

      {/* VERIFY AUTHENTICATOR */}

      {(setup.factorId || choices.length > 0) && (
        <form action={send} className="grid gap-4">
          <input type="hidden" name="action" value="verify" />

          {setup.factorId ? (
            <input type="hidden" name="factor" value={setup.factorId} />
          ) : (
            <label className="grid gap-2">
              {enrolled ? "Authenticator" : "Already scanned? Resume setup"}

              <select
                name="factor"
                className="
                  rounded-xl border
                  border-stone-400 p-3
                "
              >
                {choices.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="grid gap-2">
            Six-digit authentication code
            <input
              name="code"
              type="text"
              inputMode="numeric"
              pattern="[0-9]{6}"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              required
              className="
                rounded-xl border
                border-stone-400
                bg-transparent p-4
                text-center text-xl
                font-semibold tracking-widest
              "
            />
          </label>

          <button className="btn accent" disabled={busy}>
            Verify code
          </button>
        </form>
      )}

      <p role="status" className="text-sm font-semibold">
        {busy ? "Please wait…" : message}
      </p>
    </>
  );
}

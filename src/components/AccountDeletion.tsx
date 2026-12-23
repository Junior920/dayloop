"use client";

import { useRef, useState } from "react";
import {
  Trash2,
  ShieldAlert,
  ShieldCheck,
  LoaderCircle,
  X,
} from "lucide-react";
import { checkAccountDeletion } from "@/app/account/deletion-actions";
import "./account-deletion.css";

type Result = Awaited<ReturnType<typeof checkAccountDeletion>>;

export default function AccountDeletion() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);

  async function open() {
    setResult(null);
    setLoading(true);
    dialog.current?.showModal();

    try {
      setResult(await checkAccountDeletion());
    } catch {
      setResult({
        eligible: false,
        blockers: ["Unable to check your account. Please try again."],
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="dla-panel dl-danger-zone">
      <h2>Danger zone</h2>

      <div className="dl-danger-row">
        <div className="dl-danger-icon">
          <Trash2 size={23} strokeWidth={1.8} />
        </div>

        <div className="dl-danger-content">
          <h3>Delete your account</h3>
          <p>
            Permanently delete your Dayloop account
            and eligible personal information.
          </p>

          <button
            type="button"
            className="dl-danger-button"
            onClick={open}
            disabled={loading}
          >
            Delete account
          </button>
        </div>
      </div>

      <dialog
        ref={dialog}
        className="dl-logout-dialog"
        aria-label="Account deletion"
      >
        <div className="dl-logout-inner">
          <button
            type="button"
            className="dl-logout-close"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>

          <div className="dl-danger-icon">
            <ShieldAlert size={26} />
          </div>

          <h2>Delete your account?</h2>

          <p>
            Account deletion is permanent.
            We must check your account before continuing.
          </p>

          {loading && (
            <div className="dl-deletion-check" role="status">
              <LoaderCircle
                size={20}
                className="dl-logout-spinner"
              />
              Checking your account...
            </div>
          )}

          {!loading && result && !result.eligible && (
            <div className="dl-deletion-blockers" role="status">
              <strong>Before you can continue</strong>

              <ul>
                {result.blockers.map((blocker) => (
                  <li key={blocker}>{blocker}</li>
                ))}
              </ul>
            </div>
          )}

          {!loading && result?.eligible && (
            <div className="dl-deletion-ready" role="status">
              <ShieldCheck size={22} />
              <div>
                <strong>Initial account checks passed</strong>
                <p>
                  Identity verification is required.
                  Permanent deletion is not yet enabled.
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            className="dl-logout-cancel"
            onClick={() => dialog.current?.close()}
          >
            Keep my account
          </button>
        </div>
      </dialog>
    </section>
  );
}

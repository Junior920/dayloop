"use client";

import { logout } from "@/app/auth/actions";
import { device } from "@/app/push";
import { useFormStatus } from "react-dom";
import { useRef } from "react";
import { LogOut, LoaderCircle, X } from "lucide-react";
import "./sign-out.css";

async function disconnect() {
  const reg = await navigator.serviceWorker.getRegistration("/");

  if (!reg) return;

  const sub = await reg.pushManager?.getSubscription();

  if (sub) {
    await Promise.allSettled([
      device("disable", sub.toJSON()),
      sub.unsubscribe(),
    ]);
  }

  const alerts = await reg.getNotifications();
  alerts.forEach((alert) => alert.close());
}

async function leave() {
  if ("serviceWorker" in navigator) {
    await Promise.race([
      disconnect().catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
  }

  await logout();
}

function ConfirmButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="dl-logout-confirm"
    >
      {pending ? (
        <LoaderCircle size={18} className="dl-logout-spinner" />
      ) : (
        <LogOut size={18} />
      )}
      {pending ? "Signing out..." : "Sign out"}
    </button>
  );
}

export default function SignOut({ browser = false }) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        className="dl-logout-trigger"
        onClick={() => dialog.current?.showModal()}
      >
        <LogOut size={19} strokeWidth={1.8} />
        <span>
          {browser ? "Sign out of this browser" : "Sign out"}
        </span>
      </button>

      <dialog
        ref={dialog}
        className="dl-logout-dialog"
        aria-label="Confirm sign out"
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

          <div className="dl-logout-icon">
            <LogOut size={27} strokeWidth={1.7} />
          </div>

          <h2>Sign out of Dayloop?</h2>

          <p>
            You can sign in again at any time to access
            your bookings, tickets and businesses.
          </p>

          <div className="dl-logout-actions">
            <button
              type="button"
              className="dl-logout-cancel"
              onClick={() => dialog.current?.close()}
            >
              Stay signed in
            </button>

            <form action={leave}>
              <ConfirmButton />
            </form>
          </div>
        </div>
      </dialog>
    </>
  );
}

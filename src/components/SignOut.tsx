"use client";

import { logout } from "@/app/auth/actions";
import { device } from "@/app/push";
import { useFormStatus } from "react-dom";

// DISCONNECT THIS BROWSER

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

// SIGN OUT

async function leave() {
  if ("serviceWorker" in navigator) {
    await Promise.race([
      disconnect().catch(() => undefined),

      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
  }

  await logout();
}

// SIGN OUT BUTTON

function Button({ browser }: { browser: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className={browser ? "underline" : "help"}
    >
      {pending
        ? "Signing out…"
        : browser
          ? "Sign out of this browser"
          : "Sign out"}
    </button>
  );
}

export default function SignOut({ browser = false }) {
  return (
    <form action={leave}>
      <Button browser={browser} />
    </form>
  );
}

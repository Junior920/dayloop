"use client";

import { useEffect, useState } from "react";
import { device } from "@/app/push";

export default function PushDevice() {
  const [worker, setWorker] = useState<ServiceWorkerRegistration>();

  const [enabled, setEnabled] = useState(false);

  const [busy, setBusy] = useState(false);

  const [message, setMessage] = useState("Checking this browser…");

  // CHECK DEVICE REGISTRATION

  useEffect(() => {
    let active = true;

    async function check() {
      if (!window.isSecureContext || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        setMessage("Device alerts are unavailable here. You can still check your inbox.");

        return;
      }

      await navigator.serviceWorker.register("/dayloop-sw.js");

      const reg = await navigator.serviceWorker.ready;

      const sub = await reg.pushManager.getSubscription();

      const status = sub ? await device("status", sub.toJSON()) : "off";

      if (!active) return;

      // REMOVE A PREVIOUS ACCOUNT'S SUBSCRIPTION

      if (sub && status === "off") {
        await sub.unsubscribe();

        if (await reg.pushManager.getSubscription()) {
          throw new Error();
        }
      }

      if (!active) return;

      setWorker(reg);
      setEnabled(status === "on");
      setMessage(Notification.permission === "denied"
        ? "Notifications are blocked. Allow them in site settings and reload this page."
        : "");
    }

    check().catch(() => {
      if (active) {
        setMessage("Could not check this browser. Refresh to retry.");
      }
    });

    return () => {
      active = false;
    };
  }, []);

  // ENABLE OR DISABLE NOTIFICATIONS

  async function toggle() {
    if (!worker || busy) return;

    setBusy(true);
    setMessage("");

    try {
      const manager = worker.pushManager;

      // DISABLE DEVICE

      if (enabled) {
        const sub = await manager.getSubscription();

        if (sub && (await device("disable", sub.toJSON())) !== "off") {
          throw new Error();
        }

        setEnabled(false);
        return;
      }

      if (Notification.permission === "denied") {
        setMessage("Allow notifications in site settings, then try again.");
        return;
      }

      // LOAD PUBLIC KEY

      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

      if (!key) {
        setMessage("Device alerts are not configured yet. Your inbox is still available.");

        return;
      }

      // REGISTER BROWSER

      const sub = await manager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key,
      });

      const result = await device("enable", sub.toJSON());

      if (result === "linked") {
        setMessage("Disable alerts on the previous account first.");

        return;
      }

      if (result !== "on") {
        throw new Error();
      }

      setEnabled(true);
    } catch {
      setMessage(
        Notification.permission === "denied"
          ? "Allow notifications in site settings."
          : "Could not update this device. Refresh and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dnDevice">
      <strong>Browser alerts</strong>
      {worker && (
        <button
          type="button"
          className="dnBtn"
          aria-pressed={enabled}
          aria-label="Alerts on this browser"
          disabled={busy}
          onClick={toggle}
        >
          {busy ? "Updating…" : enabled ? "Alerts on · Turn off" : "Alerts off · Turn on"}
        </button>
      )}

      <p role="status" className="text-sm">
        {message}
      </p>
    </div>
  );
}

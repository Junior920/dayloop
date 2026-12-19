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
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setMessage("Push is unavailable in this browser.");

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
      setMessage("");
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

      // LOAD PUBLIC KEY

      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

      if (!key) {
        setMessage("Missing public key. Restart the development server.");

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
    <div className="my-4 grid gap-2">
      {worker && (
        <button
          type="button"
          className="btn outline"
          disabled={busy}
          onClick={toggle}
        >
          {enabled
            ? "Disable alerts on this device"
            : "Enable alerts on this device"}
        </button>
      )}

      <p role="status" className="text-sm">
        {message}
      </p>
    </div>
  );
}

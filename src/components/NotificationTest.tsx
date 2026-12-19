"use client";

import { useState } from "react";

export default function NotificationTest() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function test() {
    if (
      !window.isSecureContext ||
      !("Notification" in window) ||
      !("serviceWorker" in navigator)
    ) {
      setMessage("Use a supported browser on localhost or HTTPS.");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const permission = await Notification.requestPermission();

      if (permission === "denied") {
        setMessage("Allow notifications in your browser’s site settings.");
        return;
      }

      if (permission !== "granted") {
        setMessage("Permission was not granted. You can try again.");
        return;
      }

      await navigator.serviceWorker.register("/dayloop-sw.js");

      const worker = await navigator.serviceWorker.ready;

      await worker.showNotification("Dayloop", {
        body: "Test notification. Tap to open your account.",
        tag: "dayloop-test",
      });

      setMessage("Test sent. Check your device’s notification centre.");
    } catch (error) {
      console.error("Dayloop notification error:", error);

      const reason =
        error instanceof Error
          ? error.name + " — " + error.message
          : String(error);

      setMessage(reason);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="my-3 grid gap-2">
      <button
        type="button"
        className="btn outline"
        disabled={busy}
        onClick={test}
      >
        {busy ? "Testing…" : "Test browser notifications"}
      </button>

      <p role="status" className="text-sm">
        {message}
      </p>
    </div>
  );
}

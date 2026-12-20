"use client";

import { useEffect, useRef, useState } from "react";

export default function RecordTest({
  saveAction,
}: {
  saveAction: () => Promise<string>;
}) {
  const started = useRef(false);

  const [message, setMessage] = useState("Verifying test payment…");

  useEffect(() => {
    if (started.current) return;

    started.current = true;

    saveAction()
      .then(setMessage)
      .catch(() => {
        setMessage("Refresh to retry without paying again.");
      });
  }, [saveAction]);

  return <p role="status">{message}</p>;
}

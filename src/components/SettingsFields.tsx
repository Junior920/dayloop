"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

export function ProfileDescription({ initial }: { initial: string }) {
  const [length, setLength] = useState(initial.length);
  return (
    <>
      <textarea className="op11About" name="description" defaultValue={initial}
        rows={5} maxLength={400} onChange={event => setLength(event.currentTarget.value.length)}
        placeholder="Describe your services and what customers can expect." />
      <span className="op11Counter">{length} / 400</span>
    </>
  );
}

export function SettingsSave({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn accent op11Save" disabled={pending} aria-busy={pending}>
      {pending ? "Saving…" : label}
    </button>
  );
}

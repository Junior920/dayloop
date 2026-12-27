"use client";

import { useState } from "react";
import { Copy, Check } from "lucide-react";

export default function CopyListing({ slug }: { slug: string }) {
  const [copied, setCopied] = useState("");
  const [manual, setManual] = useState("");
  const done = copied === slug;
  async function copy() {
    const url = new URL("/discover", window.location.origin);
    url.searchParams.set("shop", slug);
    try {
      await navigator.clipboard.writeText(url.href);
      setManual("");
      setCopied(slug);
    } catch {
      setCopied("");
      setManual(url.href);
    }
  }
  return (
    <div className="d70Copy">
      <button type="button" className="btn outline" onClick={copy}>
        {done ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
        <span aria-live="polite">{done ? "Link copied" : "Copy public link"}</span>
      </button>
      {manual && <label>Copy this link
        <input readOnly value={manual} onFocus={event => event.currentTarget.select()} />
      </label>}
    </div>
  );
}

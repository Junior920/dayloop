"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { Trash2, X, LoaderCircle } from "lucide-react";
import "./ticket-history.css";

function RemoveButton({ label }: { label: string }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      className="dl-ticket-remove-confirm"
      disabled={pending}
    >
      {pending && <LoaderCircle size={17} className="animate-spin" />}
      {pending ? "Removing..." : "Remove " + label}
    </button>
  );
}

export default function RemoveTicket({
  id,
  action,
  kind = "queue", ticket, date,
}: {
  kind?: "queue" | "appointment";
  ticket?: string;
  date?: string;
  id: string;
  action: (form: FormData) => Promise<void>;
}) {
  const label = kind === "appointment" ? "booking" : "ticket";
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        className="dl-ticket-remove-trigger"
        onClick={() => dialog.current?.showModal()}
        aria-label={["Remove", label, ticket, "from history"].filter(Boolean).join(" ")}
      >
        <Trash2 size={17} />
        Remove {label}
      </button>

      <dialog
        ref={dialog}
        className="dl-ticket-remove-dialog"
        aria-labelledby={"remove-title-" + id}
      >
        <div className="dl-ticket-dialog-top">
          <span className="dl-ticket-danger-icon">
            <Trash2 size={25} />
          </span>

          <button
            type="button"
            aria-label="Close confirmation"
            className="dl-ticket-dialog-close"
            onClick={() => dialog.current?.close()}
          >
            <X size={21} />
          </button>
        </div>

        <h2 id={"remove-title-" + id}>Remove this {label}?</h2>
        {ticket && <strong>{ticket}{date && " · " + date}</strong>}

        <p>
          This {label} will be removed from your personal history.
          The business&apos;s service records will not be affected.
        </p>

        <form action={action} className="dl-ticket-dialog-actions">
          <input type="hidden" name="ticket" value={id} />

          <button
            type="button"
            className="dl-ticket-keep"
            onClick={() => dialog.current?.close()}
          >
            Keep {label}
          </button>

          <RemoveButton label={label} />
        </form>
      </dialog>
    </>
  );
}

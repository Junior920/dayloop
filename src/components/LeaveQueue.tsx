"use client";

import { useId, useRef } from "react";
import { useFormStatus } from "react-dom";
import "./visit-tools.css";
import {
  LogOut,
  X,
  Ticket,
  LoaderCircle,
} from "lucide-react";

function Actions({
  close,
  ticket,
}: {
  close: () => void;
  ticket: string;
}) {
  const { pending } = useFormStatus();

  return (
    <div className="dqLeaveActions">
      <button
        type="button"
        className="dqKeep"
        disabled={pending}
        onClick={close}
      >
        Keep my place
      </button>

      <button
        type="submit"
        className="dqLeaveConfirm"
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? (
          <>
            <LoaderCircle
              size={17}
              className="dqLeaveSpinner"
              aria-hidden
            />
            Leaving...
          </>
        ) : (
          "Cancel ticket " + ticket
        )}
      </button>
    </div>
  );
}

export default function LeaveQueue({
  id,
  name,
  ticket,
  action,
}: {
  id: string;
  name: string;
  ticket: string;
  action: (form: FormData) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  const title = useId();
  const description = useId();

  function close() {
    dialog.current?.close();
  }

  return (
    <div className="dqLeave">
      <button
        type="button"
        aria-label={"Leave queue for " + name + ", ticket " + ticket}
        className="dqLeaveTrigger"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <LogOut size={18} aria-hidden />
        Leave queue · {ticket}
      </button>

      <dialog
        ref={dialog}
        className="dqLeaveDialog"
        aria-labelledby={title}
        aria-describedby={description}
      >
        <div className="dqLeaveTop">
          <span className="dqLeaveIcon">
            <LogOut size={25} aria-hidden />
          </span>

          <button
            type="button"
            className="dqLeaveClose"
            aria-label="Close confirmation"
            onClick={close}
          >
            <X size={21} aria-hidden />
          </button>
        </div>

        <h2 id={title}>
          Leave the queue for {name}?
        </h2>

        <p id={description}>
          Ticket {ticket} will be cancelled. If you rejoin, you’ll get a new place in line.
        </p>

        <div className="dqLeaveTicket">
          <div>
            <Ticket size={20} aria-hidden />
            <span>{name}</span>
          </div>

          <strong>{ticket}</strong>
        </div>

        <form action={action}>
          <input type="hidden" name="leave" value={id} />

          <Actions close={close} ticket={ticket} />
        </form>
      </dialog>
    </div>
  );
}

export function ConfirmTickets() {
  const { pending } = useFormStatus();
  return (
    <button className="dqPrimary" type="submit" disabled={pending} aria-busy={pending}>
      {pending ? <LoaderCircle className="motion-safe:animate-spin" size={20} aria-hidden /> :
        <Ticket size={20} aria-hidden />}
      {pending ? "Joining queue..." : "Confirm tickets"}
    </button>
  );
}

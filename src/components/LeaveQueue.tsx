"use client";

import { useId, useRef } from "react";
import { useFormStatus } from "react-dom";
import {
  LogOut,
  X,
  Ticket,
  LoaderCircle,
} from "lucide-react";

function Actions({
  close,
}: {
  close: () => void;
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
          "Leave queue"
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
        className="dqLeaveTrigger"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <LogOut size={18} aria-hidden />
        Leave queue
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
          Leave the queue?
        </h2>

        <p id={description}>
          You will lose your current place in line.
          If you rejoin, you will receive a new position.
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

          <Actions close={close} />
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

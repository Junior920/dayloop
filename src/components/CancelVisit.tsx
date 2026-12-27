"use client";

import { useId, useRef } from "react";
import { useFormStatus } from "react-dom";
import { CalendarX, X } from "lucide-react";

function Controls({ close }: { close: () => void }) {
  const { pending } = useFormStatus();
  return (
    <div className="vpActions">
      <button type="button" disabled={pending} onClick={close}>Keep appointment</button>
      <button className="vpConfirm" type="submit" aria-busy={pending} disabled={pending}>
        {pending ? "Cancelling…" : "Yes, cancel appointment"}
      </button>
    </div>
  );
}

export default function CancelVisit({ id, code, name, expected, when, owner, submitAction }: {
  id: string; code: string; name?: string | null; expected: string;
  when: string; owner: boolean; submitAction: (form: FormData) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const hint = useId();
  function close() {
    if (!dialog.current?.querySelector('[aria-busy="true"]')) dialog.current?.close();
  }
  return (
    <div className="vpCancel">
      <button type="button" className="vpTrigger" aria-haspopup="dialog"
        aria-label={"Cancel appointment " + code} onClick={() => dialog.current?.showModal()}>
        <CalendarX size={18} aria-hidden /> Cancel appointment
      </button>
      <dialog ref={dialog} className="vpDialog" aria-labelledby={heading} aria-describedby={hint}
        onCancel={event => { event.preventDefault(); close(); }}>
        <div className="vpDialogHead">
          <h2 id={heading}>Cancel appointment {code}?</h2>
          <button type="button" onClick={close} aria-label="Close"><X size={19} aria-hidden /></button>
        </div>
        <p id={hint}><strong>{name || "Customer"}</strong><br />{when}</p>
        <p>This will release the time slot. You can’t undo this cancellation.</p>
        <form action={submitAction}>
          <input type="hidden" name="cancel" value={id} />
          <input type="hidden" name="expected" value={expected} />
          {owner && <input name="owner" type="hidden" value="1" />}
          <Controls close={close} />
        </form>
      </dialog>
    </div>
  );
}

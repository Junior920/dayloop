"use client";

import { useFormStatus } from "react-dom";
import { ArrowRight, LoaderCircle } from "lucide-react";

export default function ConfirmAppointment() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      className="drConfirm"
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? (
        <>
          <LoaderCircle
            className="drSpinner"
            size={20}
            aria-hidden
          />
          Confirming appointment...
        </>
      ) : (
        <>
          Confirm appointment
          <ArrowRight size={19} aria-hidden />
        </>
      )}
    </button>
  );
}

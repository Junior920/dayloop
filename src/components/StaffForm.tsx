"use client";

import { useActionState } from "react";
import type { ReactNode } from "react";

type Props = {
  save: (previous: string, form: FormData) => Promise<string>;

  children: ReactNode;
};

export default function StaffForm({ save, children }: Props) {
  const [message, submit, pending] = useActionState(save, "");

  return (
    <form action={submit} aria-busy={pending} data-dl-staff="">
      <fieldset disabled={pending} className="grid min-w-0 gap-3">
        {children}
      </fieldset>

      <p role="status" aria-atomic="true">{pending ? "Saving…" : message}</p>
    </form>
  );
}

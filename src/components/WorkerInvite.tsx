import { redirect } from "next/navigation";
import { callback, client } from "@/lib/auth";

// GENERATE OR REVOKE AN INVITATION

async function send(form: FormData) {
  "use server";

  const db = await client(true);

  const cancel = form.get("mode") === "cancel";

  const { data, error } = await db.rpc("invite_worker", {
    p_worker: form.get("worker"),

    p_email: cancel ? null : String(form.get("email") ?? "").trim(),
  });

  if (error || !data) {
    redirect("/account?staff=failed");
  }

  if (cancel) {
    redirect("/account?staff=revoked");
  }

  redirect("/account?staff=" + data);
}

// ACCEPT EMPLOYEE INVITATION

async function accept(code: string) {
  "use server";

  const db = await client(true);

  const { data } = await db.rpc("respond_worker", {
    p_code: code,
    p_accept: true,
  });

  redirect(
    data === "joined" ? "/account?staff=joined" : "/account?staff=failed",
  );
}

// BUSINESS OWNER INVITATION FORM

export default function WorkerInvite({ id }: { id: string }) {
  return (
    <details
      className="
        my-4 rounded-xl
        border border-current/20 p-4
      "
    >
      <summary className="cursor-pointer font-semibold">Invite worker</summary>

      <form action={send} className="mt-3 grid gap-3">
        <input type="hidden" name="worker" value={id} />

        <label>
          Employee’s Dayloop email
          <input
            type="email"
            name="email"
            required
            maxLength={254}
            className="
              mt-2 w-full rounded-xl
              border bg-transparent p-3
            "
          />
        </label>

        <p>New links replace earlier invitations for this worker.</p>

        <button className="btn accent" name="mode" value="create">
          Generate link
        </button>

        <button
          formNoValidate
          className="btn outline"
          name="mode"
          value="cancel"
        >
          Revoke pending link
        </button>
      </form>
    </details>
  );
}

// EMPLOYEE INVITATION RESULTS

export async function InviteResult({
  staff,
  invite,
}: {
  staff?: string;
  invite?: string;
}) {
  // PREVIEW INVITATION

  if (invite) {
    const db = await client();

    const { data } = await db.rpc("respond_worker", {
      p_code: invite,
      p_accept: false,
    });

    if (!data) {
      return (
        <p role="alert">Check your verified email or request a fresh link.</p>
      );
    }

    return (
      <form action={accept.bind(null, invite)} className="my-5 grid gap-3">
        <strong>Worker invitation</strong>

        <p>{data}</p>

        <button className="btn accent">Accept invitation</button>
      </form>
    );
  }

  // ACCEPTANCE FEEDBACK

  if (staff === "joined") {
    return <p>Worker profile linked.</p>;
  }

  if (staff === "revoked") {
    return <p>No pending link remains.</p>;
  }

  if (staff === "failed") {
    return <p role="alert">Check the invitation and profile link.</p>;
  }

  if (!staff || !/^[0-9a-f-]{36}$/i.test(staff)) {
    return null;
  }

  // GENERATE SHAREABLE LINK

  const link = new URL("/account?invite=" + staff, callback);

  return (
    <div className="my-5 grid gap-3">
      <strong>
        Copy and share privately. Valid for 48 hours from creation.
      </strong>

      <input
        aria-label="Invitation link"
        readOnly
        value={link.toString()}
        className="
          w-full rounded-xl
          border bg-transparent p-3
        "
      />
    </div>
  );
}

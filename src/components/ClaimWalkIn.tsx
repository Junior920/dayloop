import { redirect } from "next/navigation";
import { client } from "@/lib/auth";

// CLAIM WALK-IN TICKETS

async function claim(form: FormData) {
  "use server";

  const db = await client(true);

  const { data, error } = await db.rpc("claim_walkin", {
    p_code: form.get("code"),
    p_phone: form.get("phone"),
  });

  if (!error && data === "ok") {
    redirect("/queue");
  }

  if (error) {
    redirect("/account?error=claimFailed");
  }

  if (data === "duplicate") {
    redirect("/account?error=claimDuplicate");
  }

  redirect("/account?error=claimInvalid");
}

// CUSTOMER CLAIM FORM

export default function ClaimWalkIn({ error }: { error?: string }) {
  const messages = new Map([
    ["claimFailed", "Couldn’t confirm. Check your live queue before retrying."],
    ["claimDuplicate", "An active ticket already uses one of these names."],
    [
      "claimInvalid",
      "Check the code and phone number. All tickets must still be active and the code unused and unexpired.",
    ],
  ]);

  const message = messages.get(error ?? "");

  return (
    <details
      open={!!message}
      className="
        my-4 rounded-2xl
        border border-current/20 p-4
      "
    >
      <summary className="cursor-pointer font-semibold">
        Claim walk-in tickets
      </summary>

      <form action={claim} className="mt-4 grid gap-3">
        <p>One code links everyone registered together at the desk.</p>

        <label>
          Private code
          <input
            name="code"
            required
            maxLength={24}
            autoComplete="off"
            placeholder="XXXX-XXXX-XXXX-XXXX"
            className="w-full"
          />
        </label>

        <label>
          Phone number used at the desk
          <input
            name="phone"
            required
            type="tel"
            maxLength={24}
            className="w-full"
          />
        </label>

        {message && <p role="alert">{message}</p>}

        <button className="btn accent">Claim tickets</button>
      </form>
    </details>
  );
}

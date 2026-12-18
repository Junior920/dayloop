import { revalidatePath } from "next/cache";
import { client } from "@/lib/auth";
import StaffForm from "./StaffForm";

export type Move = {
  source: string;

  choices:
    | {
        id: string;
        name: string;
      }[]
    | null;
};

type Props = {
  branch: string;
  ticket: string;
  number: number;
  move?: Move;
};

// TRANSFER CUSTOMER

async function transfer(
  branch: string,
  ticket: string,
  source: string,
  _previous: string,
  form: FormData,
) {
  "use server";

  const db = await client(true);

  const { data, error } = await db.rpc("transfer_waiting", {
    p_branch: branch,

    p_ticket: ticket,

    p_from: source,

    p_to: form.get("target"),

    p_agreed: form.has("agreed"),
  });

  revalidatePath("/branch");

  if (error) {
    return "Transfer unconfirmed. Refresh and check the worker.";
  }

  if (data === "ok") {
    revalidatePath("/account");

    revalidatePath("/queue");

    revalidatePath("/dashboard");

    return "Transferred.";
  }

  if (data === "denied") {
    return "Check your branch access.";
  }

  if (data === "consent") {
    return "Confirm the customer agreed.";
  }

  if (data === "unavailable") {
    return "That worker is no longer available.";
  }

  return "Ticket changed or busy. Refresh and check again.";
}

// TRANSFER FORM

export default function TransferTicket({
  branch,
  ticket,
  number,
  move,
}: Props) {
  if (!move?.choices?.length) {
    return <p>No other worker available for this service.</p>;
  }

  const code = "A" + String(number).padStart(3, "0");

  return (
    <details key={move.source}>
      <summary
        className="
          cursor-pointer
          font-semibold
        "
      >
        Change worker
      </summary>

      <StaffForm save={transfer.bind(null, branch, ticket, move.source)}>
        {/* SELECT NEW WORKER */}

        <label>
          New worker
          <select
            required
            name="target"
            defaultValue=""
            className="
              mt-2 block w-full
              rounded-xl border p-3
            "
          >
            <option value="">Choose a worker</option>

            {move.choices.map((worker) => (
              <option key={worker.id} value={worker.id}>
                {worker.name}
              </option>
            ))}
          </select>
        </label>

        {/* TRANSFER INFORMATION */}

        <p>{code} keeps its number and price. The wait may change.</p>

        {/* CUSTOMER AGREEMENT */}

        <label className="flex items-center gap-2">
          <input type="checkbox" name="agreed" required />
          The customer agreed to this change
        </label>

        {/* CONFIRM TRANSFER */}

        <button className="btn accent">Transfer {code}</button>
      </StaffForm>
    </details>
  );
}

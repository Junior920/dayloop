import { revalidatePath } from "next/cache";
import { client } from "@/lib/auth";
import StaffForm from "./StaffForm";

type Props = {
  branch: string;

  item: {
    id: string;
    num: number;
    state: string;
  };

  next: boolean;
};

// MANAGE TICKET ACTIONS

async function change(
  branch: string,
  id: string,
  state: string,
  _previous: string,
  form: FormData,
) {
  "use server";

  const db = await client(true);

  const { data, error } = await db.rpc("desk_ticket_action", {
    p_branch: branch,
    p_id: id,
    p_expected: state,
    p_action: form.get("step"),
  });

  revalidatePath("/branch");

  if (error) {
    return "Update unconfirmed. Refresh before retrying.";
  }

  if (data === "ok") {
    revalidatePath("/account");
    revalidatePath("/queue");
    revalidatePath("/dashboard");

    return "";
  }

  // STATUS MESSAGES

  const messages: Record<string, string> = {
    denied: "Check your branch access.",

    order: "Another customer is ahead for this worker.",

    off: "This worker is unavailable for this service.",

    conflict: "An appointment conflicts with this call.",

    blocked: "Check the worker’s capacity and active calls.",
  };

  return messages[data] ?? "Ticket changed or busy. Refresh and check again.";
}

// TICKET MANAGEMENT BUTTONS

export default function DeskTicket({ branch, item, next }: Props) {
  if (!["waiting", "called"].includes(item.state)) {
    return null;
  }

  const code = "A" + String(item.num).padStart(3, "0");

  return (
    <StaffForm
      key={item.state}
      save={change.bind(null, branch, item.id, item.state)}
    >
      {/* CALL NEXT CUSTOMER */}

      {next && item.state === "waiting" && (
        <button className="btn accent" name="step" value="call">
          Call {code}
        </button>
      )}

      {/* MARK CUSTOMER AS MISSED */}

      {item.state === "called" && (
        <details>
          <summary className="cursor-pointer">Mark missed</summary>

          <button className="btn outline" name="step" value="missed">
            Confirm missed {code}
          </button>
        </details>
      )}

      {/* CANCEL CUSTOMER TICKET */}

      <details>
        <summary className="cursor-pointer">Cancel ticket</summary>

        <button className="btn outline" name="step" value="cancel">
          Confirm cancellation of {code}
        </button>
      </details>
    </StaffForm>
  );
}

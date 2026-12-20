import { revalidatePath } from "next/cache";
import { client } from "@/lib/auth";
import WalkInForm from "./WalkInForm";

// ISSUE WALK-IN TICKETS

async function issue(branch: string, day: string, form: FormData) {
  "use server";

  const db = await client(true);

  const [service, worker, price] = String(form.get("choice")).split("|");

  const { data, error } = await db.rpc("issue_claim", {
    p_branch: branch,

    p_day: day,

    p_request: form.get("request"),

    p_service: service,

    p_worker: worker,

    p_price: Number(price),

    p_names: form.getAll("name").map((name) => String(name).trim()),

    p_phone: form.get("phone"),
  });

  revalidatePath("/branch");

  if (error?.code === "DL003") {
    return "New tickets are paused. Contact the business owner.";
  }

  if (error || typeof data !== "string") {
    return "Check the live queue before retrying.";
  }

  const messages: Record<string, string> = {
    denied: "Check your branch access.",

    invalid: "Check each name and the Ghana phone number.",

    duplicate:
      "Check for a repeated name or an active ticket with this name and phone.",

    retry: "Already submitted. Check the live queue.",

    closed: "The queue is closed or the day changed.",

    unavailable: "Check the service, worker and current price.",
  };

  return messages[data] ?? data;
}

// LOAD AVAILABLE SERVICES

export default async function DeskWalkIns({
  branch,
  day,
}: {
  branch: string;
  day: string;
}) {
  const db = await client();

  const { data, error } = await db
    .from("queue_options")
    .select("service_id,worker_id,price_pesewas,summary")
    .eq("branch_id", branch)
    .order("summary");

  if (error) {
    return <p role="alert">Could not load walk-in services.</p>;
  }

  if (!data.length) {
    return <p>No eligible worker for walk-ins right now.</p>;
  }

  return (
    <WalkInForm key={day} options={data} save={issue.bind(null, branch, day)} />
  );
}

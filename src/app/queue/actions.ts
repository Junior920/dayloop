"use server";

import { client } from "@/lib/auth";

// MANAGE CUSTOMER QUEUE ACTIONS

export async function advanceTicket(
  id: string,
  next: string,
  expected: string,
): Promise<string> {
  const db = await client(true);

  // CANCEL ANY ACTIVE TICKET

  if (next === "cancelled") {
    const result = await db.rpc("owner_cancel_ticket", {
      p_id: id,
      p_expected: expected,
    });

    return result.error ? "failed" : result.data;
  }

  // NORMAL QUEUE OPERATIONS

  const { data, error } = await db.rpc("advance_ticket", {
    p_id: id,
    p_next: next,
  });

  return error ? "failed" : data;
}

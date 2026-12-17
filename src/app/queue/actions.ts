"use server";

import { client } from "@/lib/auth";

export async function advanceTicket(id: string, next: string): Promise<string> {
  const db = await client(true);

  const { data, error } = await db.rpc("advance_ticket", {
    p_id: id,
    p_next: next,
  });

  return error ? "failed" : data;
}

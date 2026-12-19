"use server";

import { client } from "@/lib/auth";

export async function device(
  op: "status" | "enable" | "disable",
  sub: PushSubscriptionJSON,
): Promise<string> {
  const db = await client(true);

  const { data, error } = await db.rpc("push_device", {
    op,
    sub,
  });

  if (error) {
    throw new Error("Device registration failed.");
  }

  return data;
}

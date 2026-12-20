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

// CUSTOMER NOTIFICATION PREFERENCES

export async function alertOptions(prefs?: {
  progress: boolean;
  reminders: boolean;
}) {
  const db = await client(true);

  const { data, error } = await db.rpc("alert_options", {
    progress: prefs?.progress ?? null,
    reminders: prefs?.reminders ?? null,
  });

  if (error || !data) return null;

  return {
    progress: Boolean(data.progress),
    reminders: Boolean(data.reminders),
  };
}

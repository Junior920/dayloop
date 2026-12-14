"use server";

import { client } from "@/lib/auth";

export type Slot = {
  starts_at: string;
  ends_at: string;
};

export async function loadSlots(service: string, worker: string, day: string) {
  const db = await client(true);

  if (!(await db.auth.getUser()).data.user) {
    return "signin";
  }

  const { data, error } = await db.rpc("available_slots", {
    p_service: service,
    p_worker: worker === "any" ? null : worker,
    p_day: day,
  });

  if (error) {
    return "error";
  }

  return (data ?? []) as Slot[];
}

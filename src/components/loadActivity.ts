"use server";

import { client } from "@/lib/auth";

export type Activity = {
  id: string;

  stamp: string;

  local_time: string;

  place: string;

  staff: string;

  kind: string;

  ticket: number | null;

  previous: string | null;

  current_value: string | null;
};

// LOAD OWNER ACTIVITY HISTORY

export async function loadActivity(
  shop: string,
  branch: string,
  before?: string,
  id?: string,
): Promise<Activity[] | null> {
  const db = await client();

  const { data, error } = await db.rpc("owner_activity", {
    p_shop: shop,

    p_branch: branch || null,

    p_before: before ?? null,

    p_id: id ?? null,
  });

  return error ? null : data;
}

"use server";

import { client } from "@/lib/auth";

// AUDIT RECORD STRUCTURE

type Entry = {
  scope: "account" | "business" | "subscription";
  source_id: string;
  action: string;
  occurred_at: string;
  actor_id: string;
  actor_email: string | null;
  target_id: string;
  target_name: string | null;
  reason: string;
  scheduled_end: string | null;

  adjustment: {
    plan: string | null;
    days: number | null;
    previous_end: string | null;
    new_end: string | null;
  } | null;
};

// LOAD ADMINISTRATOR ACTIVITY

export async function loadAudit(_previous: unknown, form: FormData) {
  const clear = form.get("clear") === "yes";

  const search = clear
    ? ""
    : String(form.get("q") ?? "")
        .trim()
        .slice(0, 100);

  const filter = String(form.get("scope"));

  const scope =
    !clear && ["account", "business", "subscription"].includes(filter)
      ? filter
      : "all";

  const n = Number(form.get("page"));

  const page = !clear && Number.isInteger(n) && n >= 1 && n <= 1000000 ? n : 1;

  const failed = {
    search,
    scope,
    page,
    error: true,
    total: 0,
    records: [] as Entry[],
  };

  try {
    const db = await client();

    const { data, error } = await db.rpc("admin_audit_log", {
      p_scope: scope,
      p_search: search,
      p_page: page,
    });

    if (
      error ||
      !Array.isArray(data?.records) ||
      !Number.isSafeInteger(data.total)
    ) {
      return failed;
    }

    return {
      search,
      scope,
      page,
      error: false,
      total: Number(data.total),
      records: data.records as Entry[],
    };
  } catch {
    return failed;
  }
}

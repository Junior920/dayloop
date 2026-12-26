import { client } from "@/lib/auth";
import { cache } from "react";
import Inbox, { UnreadCount } from "./Inbox";

async function read(
  before: string | null,
  mark: string | null,
  scope?: string,
) {
  "use server";

  const db = await client(true);

  const { data, error } = scope
    ? await db.rpc("clear_inbox", {
        p_scope: scope,
        p_id: mark,
      })
    : await db.rpc("my_inbox", {
        p_before: before,
        p_read: mark,
      });

  return error ? null : data;
}

// Share only the current render's initial read. Mutations always call read directly.
const latest = cache(async () => {
  try {
    return await read(null, null);
  } catch {
    return null;
  }
});

export async function InboxBadge() {
  const page = await latest();
  const count = Number(page?.unread) || 0;
  return <UnreadCount key={count} initial={count} />;
}

export default async function Notifications() {
  return <Inbox initial={await latest()} load={read} />;
}

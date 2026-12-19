import { client } from "@/lib/auth";
import Inbox from "./Inbox";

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

export default async function Notifications() {
  return <Inbox initial={await read(null, null)} load={read} />;
}

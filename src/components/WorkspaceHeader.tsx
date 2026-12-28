import { Suspense } from "react";
import CustomerHeader from "./CustomerHeader";
import { InboxBadge } from "./Notifications";

type HeaderUser = {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
};

export default function WorkspaceHeader({ user, workspace, homeHref, inboxHref }: {
  user: HeaderUser;
  workspace: string;
  homeHref: string;
  inboxHref: string;
}) {
  const info = user.user_metadata;
  const name = [info?.display_name, info?.full_name, info?.name].find(
    (value): value is string => typeof value === "string" && Boolean(value.trim())
  );
  return (
    <CustomerHeader name={name} email={user.email} workspace={workspace} homeHref={homeHref} inboxHref={inboxHref}
      badge={<Suspense key={user.id} fallback={null}><InboxBadge /></Suspense>} />
  );
}

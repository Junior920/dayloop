import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import Notifications from "./Notifications";
import "../app/account/account-v1.css";
import "./workspace-v80.css";

export default function WorkspaceInbox({ back, label }: { back: string; label: string }) {
  return (
    <div className="dl-account v80Inbox">
      <div className="dla-content">
        <Link className="v80Back" href={back}><ArrowLeft size={17} aria-hidden="true" />{label}</Link>
        <p className="v80Scope">All workspaces share this inbox. Reading or deleting a message updates it everywhere.</p>
        <section className="dla-panel dlInboxPanel">
          <Suspense fallback={<p role="status">Loading notifications…</p>}>
            <Notifications />
          </Suspense>
        </section>
      </div>
    </div>
  );
}

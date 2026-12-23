import ClaimWalkIn from "@/components/ClaimWalkIn";
import Notifications from "@/components/Notifications";
import BranchStaff from "@/components/BranchStaff";
import Workday from "@/components/Workday";
import { InviteResult } from "@/components/WorkerInvite";
import Businesses from "@/components/Businesses";
import { redirect } from "next/navigation";
import { client, currentUser } from "@/lib/auth";
import SignOut from "@/components/SignOut";
import Access from "@/components/Access";
import Credentials from "@/components/Credentials";

export const dynamic = "force-dynamic";

export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    shop?: string;
    staff?: string;
    invite?: string;
    work?: string;
  }>;
}) {
  const user = await currentUser();

  if (!user) {
    redirect("/sign-in");
  }

  const params = await searchParams;

  // OPEN PERSONAL WORKER DASHBOARD

  if (params.work === "1") {
    return (
      <div id="home" className="workday">
        <Workday />
      </div>
    );
  }

  const db = await client();

  // CHECK EMPLOYEE ACCOUNT CONNECTIONS

  const roles = await db
    .from("branch_roles")
    .select("worker_id")
    .eq("user_id", user.id)
    .eq("role", "worker")
    .limit(1);

  const metadata = user.user_metadata;

  const name = [
    metadata.display_name,
    metadata.full_name,
    metadata.name,
  ].find(
    (value): value is string =>
      typeof value === "string" && value.trim().length > 0
  )?.trim();

  return (
    <Access>
      {/* ACCOUNT INFORMATION */}

      <small>MY ACCOUNT</small>

      <h3>
        Welcome
        {typeof name === "string" ? ", " + name : ""}.
      </h3>

      <p>{user.email}</p>

      {/* CUSTOMER NOTIFICATIONS */}

      <Notifications key={user.id} />

      <ClaimWalkIn error={(await searchParams).error} />

      {/* EMPLOYEE INVITATIONS */}

      <InviteResult staff={params.staff} invite={params.invite} />

      {/* WORKER ACCESS */}

      {roles.error && <p role="alert">Could not check worker access.</p>}

      {!!roles.data?.length && (
        <a className="btn solid" href="/account?work=1">
          Worker mode →
        </a>
      )}

      {/* CUSTOMER MODE */}

      <a className="btn accent" href="/discover">
        Customer mode →
      </a>

      {/* BUSINESS MODE */}
      <BranchStaff />
      <Businesses status={params.shop} />

      <hr />

      {/* PASSWORD MANAGEMENT */}

      <h3>Set a new password</h3>

      <Credentials change />

      {/* SIGN OUT */}

      {params.error === "logout" && (
        <p role="alert">Couldn’t sign out. Try again.</p>
      )}

      <SignOut />
    </Access>
  );
}

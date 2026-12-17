import { InviteResult } from "@/components/WorkerInvite";
import Businesses from "@/components/Businesses";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { logout } from "@/app/auth/actions";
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
  }>;
}) {
  const user = await currentUser();

  if (!user) {
    redirect("/sign-in");
  }

  const name = user.user_metadata.display_name;

  const params = await searchParams;

  return (
    <Access>
      <small>MY ACCOUNT</small>

      <h3>
        Welcome
        {typeof name === "string" ? ", " + name : ""}.
      </h3>

      <p>{user.email}</p>

      {/* EMPLOYEE INVITATIONS */}

      <InviteResult staff={params.staff} invite={params.invite} />

      {/* CUSTOMER MODE */}

      <a className="btn accent" href="/discover">
        Customer mode →
      </a>

      {/* BUSINESS MANAGEMENT */}

      <Businesses status={params.shop} />

      <hr />

      {/* PASSWORD MANAGEMENT */}

      <h3>Set a new password</h3>

      <Credentials change />

      {/* SIGN OUT */}

      {params.error === "logout" && (
        <p role="alert">Couldn’t sign out. Try again.</p>
      )}

      <form action={logout}>
        <button className="help">Sign out</button>
      </form>
    </Access>
  );
}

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
  }>;
}) {
  const user = await currentUser();

  if (!user) {
    redirect("/sign-in");
  }

  const name = user.user_metadata.display_name;

  return (
    <Access>
      <small>MY ACCOUNT</small>

      <h3>Welcome{typeof name === "string" ? ", " + name : ""}.</h3>

      <p>{user.email}</p>

      <a className="btn accent" href="/discover">
        Customer mode →
      </a>

      <Businesses status={(await searchParams).shop} />

      <hr />

      <h3>Set a new password</h3>

      <Credentials change />

      {(await searchParams).error === "logout" && (
        <p role="alert">Couldn’t sign out. Try again.</p>
      )}

      <form action={logout}>
        <button className="help">Sign out</button>
      </form>
    </Access>
  );
}

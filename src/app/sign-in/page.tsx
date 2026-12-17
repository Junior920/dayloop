import Access from "@/components/Access";
import Credentials from "@/components/Credentials";

import { currentUser, url, key } from "@/lib/auth";
import { logout } from "@/app/auth/actions";

export default async function SignIn({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
  }>;
}) {
  const { error } = await searchParams;

  const user = await currentUser();

  return (
    <Access>
      {!url || !key ? (
        <p>
          Authentication isn’t connected yet. Add the Dayloop Supabase project
          settings and restart the server.
        </p>
      ) : (
        <>
          {/* AUTHENTICATION ERRORS */}

          {error === "link" && (
            <p role="alert">
              This link expired or was opened in another browser. Try signing in
              or request a fresh recovery link.
            </p>
          )}

          {/* EXISTING SESSION */}

          {user && (
            <form action={logout} className="mb-5">
              <p>
                You’re already signed in on this browser. You can sign in with
                another account below.
              </p>

              <button type="submit" className="underline">
                Sign out of this browser
              </button>
            </form>
          )}

          {/* SIGN-IN AND REGISTRATION FORM */}

          <Credentials />
        </>
      )}
    </Access>
  );
}

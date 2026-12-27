import Access from "@/components/Access";
import Credentials from "@/components/Credentials";
import { redirect } from "next/navigation";
import { currentUser, url, key } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SignIn({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    setup?: string;
  }>;
}) {
  const { error, setup } = await searchParams;
  const user = await currentUser();

  // Authenticated users do not need the sign-in screen.
  if (user) {
    redirect("/account");
  }

  return (
    <Access authentication>
      {!url || !key ? (
        <p role="alert">
          Authentication isn’t connected yet. Add the Dayloop Supabase
          project settings and restart the server.
        </p>
      ) : (
        <>
          {error === "google" && (
            <div className="dl-auth-feedback is-error" role="alert">
              Google sign-in could not be started. Please try again
              or continue with your email.
            </div>
          )}

          {error === "link" && (
            <div className="dl-auth-feedback is-error" role="alert">
              This link expired or was opened in another browser.
              Try signing in or request a fresh recovery link.
            </div>
          )}

          <Credentials businessSetup={setup === "business" && !error} />
        </>
      )}
    </Access>
  );
}

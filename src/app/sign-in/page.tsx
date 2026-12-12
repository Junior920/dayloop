import Access from "@/components/Access";
import Credentials from "@/components/Credentials";
import { currentUser, url, key } from "@/lib/auth";
import { redirect } from "next/navigation";
export default async function SignIn({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  if (await currentUser()) redirect("/account");
  return (
    <Access>
      {!url || !key ? (
        <p>
          Authentication isn’t connected yet. Add the Dayloop Supabase project
          settings and restart the server.
        </p>
      ) : (
        <>
          {error === "link" && (
            <p role="alert">
              This link expired or was opened in another browser. Try signing in
              or request a fresh recovery link.
            </p>
          )}
          <Credentials />
        </>
      )}
    </Access>
  );
}

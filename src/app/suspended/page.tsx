import { ShieldAlert } from "lucide-react";
import { redirect } from "next/navigation";
import { client } from "@/lib/auth";

export const dynamic = "force-dynamic";

// SIGN OUT CURRENT SESSION

async function signOut() {
  "use server";

  const db = await client(true);

  await db.auth.signOut({
    scope: "local",
  });

  redirect("/sign-in");
}

// RESTRICTED ACCOUNT PAGE

export default async function SuspendedPage() {
  const db = await client();

  const {
    data: { user },
    error: authError,
  } = await db.auth.getUser();

  if (!user && (!authError || authError.name === "AuthSessionMissingError")) {
    redirect("/sign-in");
  }

  const { data, error } = user
    ? await db.rpc("my_account_suspended")
    : { data: null, error: null };

  const suspended =
    data === true ||
    (error?.code === "PT403" && error.message === "DAYLOOP_ACCOUNT_SUSPENDED");

  if (user && !error && data === false) {
    redirect("/account");
  }

  return (
    <main
      className="
        mx-auto flex min-h-screen
        max-w-xl items-center
        px-6 py-16
      "
    >
      <section
        className="
          w-full rounded-3xl
          border border-stone-400/30
          p-7 sm:p-10
        "
      >
        <div
          className="
            flex h-16 w-16
            items-center justify-center
            rounded-2xl bg-[#b54719]/10
          "
        >
          <ShieldAlert size={32} className="text-[#b54719]" />
        </div>

        <p
          className="
            mt-7 text-xs font-bold
            uppercase tracking-widest
            text-[#b54719]
          "
        >
          Dayloop · Account access
        </p>

        <h1
          className="mt-3"
          style={{
            fontSize: "34px",
            fontWeight: 700,
            lineHeight: 1.15,
          }}
        >
          {suspended ? "Account suspended" : "Unable to verify access"}
        </h1>

        {suspended ? (
          <>
            <p className="mt-5 leading-7">
              Your Dayloop account has been suspended. Access to your account is
              currently restricted.
            </p>

            <p className="mt-4 leading-7">
              If your suspension is temporary, access will be restored
              automatically when the suspension period ends.
            </p>

            <div
              className="
                mt-6 rounded-2xl
                border border-stone-400/30
                p-5
              "
            >
              <strong>Think this is a mistake?</strong>

              <p className="mt-2 text-sm leading-6">
                Contact Dayloop support to request a review of your account.
              </p>
            </div>
          </>
        ) : (
          <p role="alert" className="mt-5 leading-7">
            We couldn’t verify your account access. Please check your connection
            and try again.
          </p>
        )}

        <div
          className="
            mt-8 flex flex-wrap
            items-center gap-5
          "
        >
          <form action="/suspended" method="get">
            <button type="submit" className="btn accent">
              Check access again
            </button>
          </form>

          <form action={signOut}>
            <button type="submit" className="font-semibold underline">
              Sign out
            </button>
          </form>
        </div>

        <p className="mt-8 text-xs opacity-60">Dayloop · Account protection</p>
      </section>
    </main>
  );
}

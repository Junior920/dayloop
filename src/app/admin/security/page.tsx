import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { client } from "@/lib/auth";
import Authenticator from "./Authenticator";

export const dynamic = "force-dynamic";

// VERIFY ADMINISTRATOR IDENTITY

async function admin(write = false) {
  const db = await client(write);

  const {
    data: { user },
  } = await db.auth.getUser();

  if (!user) {
    redirect("/sign-in");
  }

  const { data: role, error } = await db.rpc("my_platform_role");

  if (
    error ||
    !["super_admin", "operations", "support", "finance"].includes(role)
  ) {
    notFound();
  }

  const factors = (user.factors ?? []).filter((f) => f.factor_type === "totp");

  return {
    db,
    factors,
    id: user.id,
  };
}

// AUTHENTICATOR ACTIONS

async function submit(expected: string, form: FormData) {
  "use server";

  const { db, factors, id } = await admin(true);

  if (expected !== id) {
    return {
      error: "Account changed. Reload this page.",
    };
  }

  const action = form.get("action");

  const verified = factors.filter((f) => f.status === "verified");

  // START AUTHENTICATOR ENROLMENT

  const backup = verified.length === 1;

  const prefix = backup
    ? "Dayloop Backup "
    : "Dayloop Admin ";

  if (action === "start" || action === "backup") {

    if (
      verified.length > 1 ||
      action !== (backup ? "backup" : "start")
    ) {
      return {
        error: "Authenticator settings changed. Reload this page.",
      };
    }

    if (backup) {
      const { data, error } = await db.auth.getClaims();

      if (
        error ||
        data?.claims.sub !== id ||
        data.claims.aal !== "aal2"
      ) {
        return {
          error: "Verify your existing authenticator first.",
        };
      }
    }
    const { data, error } = await db.auth.mfa.enroll({
      factorType: "totp",
      issuer: "Dayloop",
      friendlyName: prefix + crypto.randomUUID().slice(0, 8),
    });

    if (error || !data) {
      return {
        error: "Could not start setup. Check the TOTP settings in Supabase.",
      };
    }

    // PREPARE PRIVATE QR CODE

    const svg = data.totp.qr_code;

    if (!svg.startsWith("data:image/svg+xml") || !svg.includes(",")) {
      return {
        error: "Could not display the QR code.",
      };
    }

    return {
      factorId: data.id,

      qr:
        "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(svg.slice(svg.indexOf(",") + 1)),
    };
  }

  // VALIDATE VERIFICATION REQUEST

  const factorId = String(form.get("factor") ?? "");

  const code = String(form.get("code") ?? "").trim();

  const factor = factors.find((f) => f.id === factorId);

  if (
    action !== "verify" ||
    !factor ||
    !/^\d{6}$/.test(code) ||
    (factor.status !== "verified" &&
      (verified.length > 1 ||
        !factor.friendly_name?.startsWith(prefix)))
  ) {
    return {
      error: "Check the selected authenticator and six-digit code.",
    };
  }

  // PROTECT BACKUP ENROLMENT

  if (factor.status !== "verified" && backup) {
    const { data, error } = await db.auth.getClaims();

    if (
      error ||
      data?.claims.sub !== id ||
      data.claims.aal !== "aal2"
    ) {
      return {
        error: "Verify your existing authenticator first.",
      };
    }
  }

  // VERIFY AUTHENTICATOR CODE

  const { error } = await db.auth.mfa.challengeAndVerify({
    factorId,
    code,
  });

  if (error) {
    return {
      error: "Verification failed. Wait for a fresh code and try again.",
    };
  }

  return {
    done: true,
  };
}

// ADMINISTRATOR SECURITY PAGE

export default async function SecurityPage() {
  const { db, factors, id } = await admin();

  const { data, error } = await db.auth.getClaims();

  if (error || data?.claims.sub !== id) {
    return <p className="p-8">Session unavailable. Sign in again.</p>;
  }

  const verified = factors.filter((f) => f.status === "verified");

  const active = verified.length > 0 && data.claims.aal === "aal2";

  const choices = verified.length
    ? verified
    : factors.filter((f) => f.friendly_name?.startsWith("Dayloop Admin "));

  return (
    <main className="mx-auto max-w-lg px-5 py-12">
      <Link className="text-sm font-semibold underline" href="/admin">
        ← Back to administration
      </Link>

      <section
        className="
          mt-6 grid gap-5
          rounded-2xl
          border border-stone-400/30
          p-6
        "
      >
        <span
          className="
            text-xs font-bold
            uppercase tracking-widest
          "
          style={{ color: "#b94718" }}
        >
          Dayloop · Security
        </span>

        <h1
          style={{
            fontSize: 26,
            lineHeight: 1.2,
            margin: 0,
            fontWeight: 700,
          }}
        >
          Administrator security
        </h1>

        {active ? (
          <div
            role="status"
            className="
              rounded-2xl
              border border-green-500/30
              bg-green-500/5 p-5
            "
          >
            <strong className="text-green-700">
              Two-factor verification complete
            </strong>

            <p className="mt-3 text-sm">
              This session has completed two-factor authentication.
            </p>

            <p className="mt-3 text-sm font-semibold">Security level · AAL2</p>

            <Link href="/admin" className="btn accent mt-5">
              Continue to dashboard
            </Link>
          </div>
        ) : (
          <Authenticator
            key={id}
            enrolled={verified.length > 0}
            choices={choices.map((f) => ({
              id: f.id,
              label: f.friendly_name || "Authenticator",
            }))}
            submitAction={submit.bind(null, id)}
          />
        )}
        {active && verified.length === 1 && (
          <Authenticator
            key={id + "-backup"}
            backup
            enrolled={false}
            choices={factors
              .filter(
                (f) =>
                  f.status === "unverified" &&
                  f.friendly_name?.startsWith("Dayloop Backup ")
              )
              .map((f) => ({
                id: f.id,
                label: f.friendly_name || "Backup",
              }))}
            submitAction={submit.bind(null, id)}
          />
        )}

        {active && verified.length > 1 && (
          <p role="status">
            {verified.length} authenticators verified.
          </p>
        )}
      </section>
    </main>
  );
}

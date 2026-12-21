import AdminAuditLog from "@/components/AdminAuditLog";
import { loadAudit } from "./audit";
import AdminAccountActivity from "@/components/AdminAccountActivity";
import AdminUsers from "@/components/AdminUsers";
import AdminGrowth from "@/components/AdminGrowth";
import AdminTransactions from "@/components/AdminTransactions";
import AdminPayments from "@/components/AdminPayments";
import AdminBusinesses from "@/components/AdminBusinesses";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { client, currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// SEARCH REGISTERED USER ACCOUNTS

async function loadUsers(_previous: unknown, form: FormData) {
  "use server";

  const db = await client();

  const clear = form.get("clear") === "yes";

  const search = clear
    ? ""
    : String(form.get("search") ?? "")
        .trim()
        .slice(0, 100);

  const role = clear ? "all" : String(form.get("role") ?? "all");

  const requestedPage = Number(form.get("page") ?? 1);

  const page =
    Number.isInteger(requestedPage) &&
    requestedPage >= 1 &&
    requestedPage <= 1000000
      ? requestedPage
      : 1;

  const { data, error } = await db.rpc("admin_user_directory", {
    p_search: search,
    p_role: role,
    p_page: page,
  });

  return {
    accounts: error || !Array.isArray(data) ? [] : data,
    search,
    role,
    page,
    error: Boolean(error),
  };
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{
    transaction?: string;
    paymentStatus?: string;
    cycle?: string;
    transactionPage?: string;
    search?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;

  const search =
    typeof params.search === "string" ? params.search.trim().slice(0, 100) : "";

  const requestedPage = Number(params.page);

  const page =
    Number.isInteger(requestedPage) &&
    requestedPage >= 1 &&
    requestedPage <= 1000000
      ? requestedPage
      : 1;
  const user = await currentUser();

  if (!user) {
    redirect("/sign-in");
  }

  const db = await client();

  // IDENTIFY ADMINISTRATOR BEFORE LOADING DATA

  const { data: administratorRole, error: roleError } =
    await db.rpc("my_platform_role");

  if (
    roleError ||
    !["super_admin", "operations", "support", "finance"].includes(
      administratorRole,
    )
  ) {
    notFound();
  }

  // REQUIRE TWO-FACTOR AUTHENTICATION

  const { data: session, error: sessionError } =
    await db.auth.getClaims();

  if (sessionError || session?.claims.sub !== user.id) {
    redirect("/sign-in");
  }

  if (session.claims.aal !== "aal2") {
    redirect("/admin/security");
  }

  // LOAD PROTECTED PLATFORM DATA

  const { data, error } = await db.rpc("platform_overview");

  if (error) {
    return (
      <p role="alert" className="p-8">
        Could not load the platform overview.
      </p>
    );
  }

  if (!data) {
    notFound();
  }

  const isSuperAdmin = administratorRole === "super_admin";

  // ADMINISTRATOR DASHBOARD PERMISSIONS

  const canViewAccounts =
    isSuperAdmin ||
    administratorRole === "operations" ||
    administratorRole === "support";

  const canManageBusinesses =
    isSuperAdmin || administratorRole === "operations";

  const canViewFinance = isSuperAdmin || administratorRole === "finance";

  const roleLabels: Record<string, string> = {
    super_admin: "Super Admin",
    operations: "Operations",
    support: "Support",
    finance: "Finance",
  };

  const roleLabel = roleLabels[administratorRole];

  // SUPER ADMIN AUDIT LOG

  const audit = isSuperAdmin ? await loadAudit(null, new FormData()) : null;

  // PLATFORM STATISTICS

  const totals = data as Record<string, number>;

  const groups = [
    [
      "Platform",
      "Registered accounts",
      "Businesses",
      "Branches",
      "Active workers",
    ],
    [
      "Subscriptions",
      "Free trials",
      "Active subscriptions",
      "Complimentary subscriptions",
      "In grace period",
      "Expired",
      "Cancelled",
      "No plan",
    ],
  ];

  // TRANSACTION FILTERS

  const transactionParams = await searchParams;

  const transactionSearch =
    typeof transactionParams.transaction === "string"
      ? transactionParams.transaction
      : "";

  const transactionStatus =
    transactionParams.paymentStatus === "recorded" ||
    transactionParams.paymentStatus === "unrecorded"
      ? transactionParams.paymentStatus
      : "all";

  const transactionCycle =
    transactionParams.cycle === "monthly" ||
    transactionParams.cycle === "annual"
      ? transactionParams.cycle
      : "all";

  const transactionPage = Number(transactionParams.transactionPage ?? "1");

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <Link href="/account" className="text-sm font-semibold underline">
        ← Back to account
      </Link>

      {/* ADMIN HEADER */}

      <header
        className="mt-8"
        style={{
          position: "static",
          display: "block",
          height: "auto",
          background: "transparent",
          border: "none",
        }}
      >
        <span
          className="text-xs font-bold uppercase tracking-widest"
          style={{ color: "#b94718" }}
        >
          Dayloop · {roleLabel}
        </span>

        <h1
          style={{
            fontSize: "clamp(28px, 4vw, 38px)",
            lineHeight: 1.2,
            letterSpacing: "-0.035em",
            fontWeight: 700,
            marginTop: "10px",
            marginBottom: "8px",
          }}
        >
          Platform overview
        </h1>

        <p className="text-sm opacity-70">
          All businesses · Test payments excluded
        </p>
      </header>

      {/* ADMINISTRATOR SECURITY */}

      <div
        className="
    mt-6 flex flex-wrap
    items-center justify-between
    gap-4 rounded-2xl
    border border-stone-400/30
    p-5
  "
      >
        <div>
          <strong>Administrator security</strong>

          <p className="mt-2 text-sm opacity-70">
            Set up or verify two-factor authentication.
          </p>
        </div>

        <Link href="/admin/security" className="btn accent">
          Security settings
        </Link>
      </div>

      {/* STATISTICS */}

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {groups.map(([title, ...labels]) => (
          <section
            key={title}
            className="
              rounded-2xl
              border border-stone-400/30
              p-6
            "
          >
            <h2
              style={{
                fontSize: "21px",
                fontWeight: 700,
                lineHeight: 1.3,
                letterSpacing: "-0.02em",
                margin: 0,
              }}
            >
              {title}
            </h2>

            <dl className="mt-4 divide-y divide-stone-400/25">
              {labels.map((label) => (
                <div
                  key={label}
                  className="
                    flex items-center
                    justify-between
                    gap-3 py-4
                  "
                >
                  <dt className="text-sm">{label}</dt>

                  <dd className="text-lg font-bold tabular-nums">
                    {totals[label]}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      {/* ACCOUNT ACTIVITY STATISTICS */}

      {canViewAccounts && <AdminAccountActivity />}

      {/* USER ACCOUNT MANAGEMENT */}

      {canViewAccounts && (
        <AdminUsers loadAction={loadUsers} viewerRole={administratorRole} />
      )}

      {/* BUSINESS MANAGEMENT */}

      {canManageBusinesses && (
        <AdminBusinesses
          search={search}
          page={page}
          isSuperAdmin={isSuperAdmin}
        />
      )}

      {/* BUSINESS GROWTH ANALYTICS */}

      {canManageBusinesses && <AdminGrowth />}

      {/* FINANCIAL REPORTING */}

      {canViewFinance && (
        <>
          <AdminPayments />

          <AdminTransactions
            search={transactionSearch}
            status={transactionStatus}
            cycle={transactionCycle}
            page={transactionPage}
          />
        </>
      )}

      {/* SUPER ADMIN AUDIT LOG */}

      {isSuperAdmin && audit && <AdminAuditLog initial={audit} />}
    </main>
  );
}

import AdminMenu from "./AdminMenu";
import { MapPin, BriefcaseBusiness } from "lucide-react";
import {
  LayoutDashboard,
  Users,
  Store,
  ChartColumn,
  Wallet,
  ScrollText,
  ShieldCheck,
  ArrowLeft,
} from "lucide-react";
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
    section?: string;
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

  // ADMINISTRATOR NAVIGATION

  const menu = [
    {
      id: "overview",
      label: "Overview",
      icon: LayoutDashboard,
      show: true,
    },
    {
      id: "users",
      label: "Users",
      icon: Users,
      show: canViewAccounts,
    },
    {
      id: "businesses",
      label: "Businesses",
      icon: Store,
      show: canManageBusinesses,
    },
    {
      id: "analytics",
      label: "Analytics",
      icon: ChartColumn,
      show: canManageBusinesses,
    },
    {
      id: "finance",
      label: "Finance",
      icon: Wallet,
      show: canViewFinance,
    },
    {
      id: "audit",
      label: "Activity log",
      icon: ScrollText,
      show: isSuperAdmin,
    },
    {
      id: "security",
      label: "Security",
      icon: ShieldCheck,
      show: true,
    },
  ].filter((item) => item.show);

  const section = params.section ?? (
    params.transaction !== undefined ||
    params.paymentStatus !== undefined ||
    params.cycle !== undefined ||
    params.transactionPage !== undefined
      ? "finance"
      : params.search !== undefined ||
        params.page !== undefined
        ? "businesses"
        : "overview"
  );

  const current = menu.find(
    (item) => item.id === section
  );

  if (!current) notFound();

  if (section === "security") {
    redirect("/admin/security");
  }

  const audit =
    isSuperAdmin && section === "audit"
      ? await loadAudit(null, new FormData())
      : null;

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
    <main data-admin-section={section}
      className="
        mx-auto grid w-full max-w-7xl
        gap-6 px-4 py-6
        lg:grid-cols-[230px_minmax(0,1fr)]
        lg:gap-10 lg:px-8 lg:py-10
      "
    >
      {/* ADMINISTRATOR SIDEBAR */}

      <AdminMenu key={section}>
<aside
        className="
          min-w-0 self-start rounded-2xl
          border border-stone-400/30
          p-4 lg:sticky lg:top-6
        "
      >
        <div className="flex items-center gap-3 px-1">
          <span
            className="
              grid size-10 place-items-center
              rounded-xl bg-[#a63e14]
              text-xl font-bold text-white
            "
          >
            D
          </span>

          <div>
            <strong className="text-lg">
              Dayloop
            </strong>

            <div className="text-xs opacity-75">
              {roleLabel}
            </div>
          </div>
        </div>

        <nav
          aria-label="Administration"
          className="
            mt-5 flex gap-1
            overflow-x-auto pb-2
            lg:flex-col
          "
        >
          {menu.map(({ id, label, icon: Icon }) => (
            <Link
              key={id}
              href={
                id === "security"
                  ? "/admin/security"
                  : id === "overview"
                    ? "/admin"
                    : "/admin?section=" + id
              }
              prefetch={false}
              aria-current={
                id === section ? "page" : undefined
              }
              className={
                "flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors " +
                (id === section
                  ? "bg-[#a63e14] !text-white"
                  : "hover:bg-stone-400/15")
              }
            >
              <Icon size={18} aria-hidden="true" />

              {label}
            </Link>
          ))}
        </nav>

        <Link
          href="/account"
          className="
            mt-3 flex items-center gap-2
            border-t border-stone-400/30
            px-2 pt-4 text-sm
          "
        >
          <ArrowLeft size={16} />
          Back to account
        </Link>
      </aside>
</AdminMenu>

      {/* DASHBOARD CONTENT */}

      <div className="min-w-0">
        <div
          className="
            text-xs font-bold uppercase
            tracking-widest opacity-70
          "
        >
          Dayloop / Administration
        </div>

        <h1
          style={{
            fontSize: "clamp(28px,4vw,38px)",
            fontWeight: 700,
            lineHeight: 1.2,
            margin: "10px 0",
            letterSpacing: "-0.035em",
          }}
        >
          {current.label}
        </h1>

        {section === "overview" && (
          <>
            <p className="text-sm opacity-75">
              All businesses. Test payments excluded.
            </p>


<dl className="dlMetrics">
  {groups[0].slice(1).map((label, i) => {
    const Icon = [
      Users,
      Store,
      MapPin,
      BriefcaseBusiness,
    ][i];

    return (
      <div key={label}>
        <dt>
          <Icon aria-hidden />
          {label}
        </dt>

        <dd>{totals[label]}</dd>
      </div>
    );
  })}
</dl>

<section className="dlPlans">
  <h2>Subscriptions</h2>

  <dl>
    {groups[1].slice(1).map((label) => (
      <div key={label}>
        <dt>{label}</dt>
        <dd>{totals[label]}</dd>
      </div>
    ))}
  </dl>
</section>

{canViewAccounts && (
              <AdminAccountActivity />
            )}
          </>
        )}

      {section === "users" && canViewAccounts && (
        <AdminUsers loadAction={loadUsers} viewerRole={administratorRole} />
      )}

      {/* BUSINESS MANAGEMENT */}

      {section === "businesses" && canManageBusinesses && (
        <AdminBusinesses
          search={search}
          page={page}
          isSuperAdmin={isSuperAdmin}
        />
      )}

      {/* BUSINESS GROWTH ANALYTICS */}

      {section === "analytics" && canManageBusinesses && <AdminGrowth />}

      {/* FINANCIAL REPORTING */}

      {section === "finance" && canViewFinance && (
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
      </div>
    </main>
  );
}

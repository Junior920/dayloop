"use client";

import AdminRoleControl from "./AdminRoleControl";
import AdminAccountControl from "./AdminAccountControl";
import AdminCustomerActivity from "./AdminCustomerActivity";
import { useActionState } from "react";

type Account = {
  account_id: string;
  email: string | null;
  verified: boolean;
  registered_at: string;
  last_sign_in: string | null;
  roles: string[];
  assignments: string[];
  total_count: number;
};

type Result = {
  accounts: Account[];
  search: string;
  role: string;
  page: number;
  error: boolean;
};

const date = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Accra",
});

const labels: Record<string, string> = {
  admin: "Platform admin",
  owner: "Business owner",
  manager: "Manager",
  receptionist: "Receptionist",
  worker: "Worker",
  customer: "Customer",
};

const initial: Result = {
  accounts: [],
  search: "",
  role: "all",
  page: 1,
  error: false,
};

export default function AdminUsers({
  loadAction,
  viewerRole,
}: {
  viewerRole: string;
  loadAction: (previous: Result, form: FormData) => Promise<Result>;
}) {
  const [result, action, pending] = useActionState(loadAction, initial);

  const total = result.accounts[0]?.total_count ?? 0;

  const pages = Math.ceil(total / 20);

  const loaded = result !== initial;

  return (
    <section
      id="users"
      className="
        mt-8 rounded-3xl
        border border-stone-400/30
        p-5 sm:p-7
      "
    >
      {/* DIRECTORY HEADING */}

      <p
        className="
          text-xs font-bold uppercase
          tracking-widest text-[#b54719]
        "
      >
        Dayloop administration
      </p>

      <h2
        className="mt-2"
        style={{
          fontSize: "26px",
          fontWeight: 700,
          lineHeight: 1.3,
        }}
      >
        User accounts
      </h2>

      <p className="mt-2 text-sm opacity-75">
        Customers, business owners, staff and administrators
      </p>

      {/* ACCOUNT SEARCH */}

      <form
        key={result.search + "|" + result.role}
        action={action}
        className="mt-6 space-y-4"
      >
        <input
          name="search"
          defaultValue={result.search}
          maxLength={100}
          placeholder="Email, account ID, business or branch"
          aria-label="Search user accounts"
          className="
            w-full rounded-xl border
            border-stone-400 p-3
          "
        />

        <select
          name="role"
          defaultValue={result.role}
          aria-label="Filter account roles"
          className="
            w-full rounded-xl border
            border-stone-400 p-3
          "
        >
          <option value="all">All accounts</option>
          <option value="customer">All customers</option>

          <option value="customer_only">Customers only</option>
          <option value="admin">Platform administrators</option>
          <option value="owner">Business owners</option>
          <option value="staff">All branch staff</option>
          <option value="manager">Managers</option>
          <option value="receptionist">Receptionists</option>
          <option value="worker">Workers</option>
          <option value="none">No assigned role</option>
        </select>

        <div className="flex flex-wrap items-center gap-5">
          <button
            type="submit"
            disabled={pending}
            className="btn accent disabled:opacity-50"
          >
            {pending ? "Loading..." : "Search accounts"}
          </button>

          <button
            type="submit"
            name="clear"
            value="yes"
            disabled={pending}
            className="underline"
          >
            Clear
          </button>
        </div>
      </form>

      {/* SEARCH RESULT */}

      {result.error && (
        <p role="alert" className="mt-5">
          Couldn’t load user accounts.
        </p>
      )}

      {loaded && !result.error && (
        <p role="status" className="mt-6 text-sm opacity-75">
          {total} {total === 1 ? "account" : "accounts"}
        </p>
      )}

      {loaded && !result.error && !result.accounts.length && (
        <p className="mt-5">No matching accounts found.</p>
      )}

      {/* ACCOUNT DIRECTORY */}

      <div className="divide-y divide-stone-400/30">
        {result.accounts.map((account) => (
          <article key={account.account_id} className="py-6">
            <div
              className="
                flex flex-wrap items-center
                justify-between gap-3
              "
            >
              <strong className="wrap-anywhere">
                {account.email ?? "No email address"}
              </strong>

              <span
                className={
                  account.verified
                    ? "rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800"
                    : "rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900"
                }
              >
                {account.verified ? "Verified" : "Unverified"}
              </span>
            </div>

            {/* ACCOUNT ROLES */}

            <div className="mt-4 flex flex-wrap gap-2">
              {account.roles.length ? (
                account.roles.map((role) => (
                  <span
                    key={role}
                    className="
                      rounded-full border
                      border-stone-400/40
                      px-3 py-1 text-xs
                      font-semibold
                    "
                  >
                    {labels[role] ?? role}
                  </span>
                ))
              ) : (
                <span className="text-sm opacity-75">No assigned role</span>
              )}
            </div>

            {/* ACCOUNT ACTIVITY */}

            <p className="mt-4 text-sm">
              Registered · {date.format(new Date(account.registered_at))}
            </p>

            <p className="mt-2 text-sm">
              Last sign-in ·{" "}
              {account.last_sign_in
                ? date.format(new Date(account.last_sign_in))
                : "Never signed in"}
            </p>

            {/* ACCOUNT DETAILS */}

            <details className="mt-5">
              <summary className="cursor-pointer font-semibold">
                Account details
              </summary>

              <div className="mt-4 space-y-4">
                <p className="wrap-anywhere text-sm">
                  Account ID · {account.account_id}
                </p>

                <div>
                  <strong className="text-sm">
                    Business and branch assignments
                  </strong>

                  {account.assignments.length ? (
                    <ul className="mt-3 space-y-2">
                      {account.assignments.map((assignment, index) => (
                        <li
                          key={index}
                          className="
                              wrap-anywhere rounded-xl
                              border border-stone-400/30
                              p-3 text-sm
                            "
                        >
                          {assignment}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm opacity-75">
                      No business or staff assignments.
                    </p>
                  )}
                </div>

                {/* ADMINISTRATOR ROLE MANAGEMENT */}

                {viewerRole === "super_admin" && (
                  <AdminRoleControl
                    id={account.account_id}
                    email={account.email}
                    reload={() => {
                      const form = new FormData();

                      form.set("search", result.search);

                      form.set("role", result.role);

                      form.set("page", String(result.page));

                      action(form);
                    }}
                  />
                )}

                {/* ACCOUNT SUSPENSION MANAGEMENT */}

                {(viewerRole === "super_admin" ||
                  viewerRole === "operations") && (
                  <AdminAccountControl
                    key={account.account_id + account.roles.join(",")}
                    accountId={account.account_id}
                    email={account.email}
                  />
                )}

                {/* CUSTOMER ACTIVITY */}

                {account.roles.includes("customer") && (
                  <AdminCustomerActivity
                    key={account.account_id}
                    customer={account.account_id}
                  />
                )}
              </div>
            </details>
          </article>
        ))}
      </div>

      {/* PAGINATION */}

      {(pages > 1 || result.page > 1) && (
        <form
          action={action}
          className="
            mt-5 flex items-center
            justify-between gap-3
            border-t border-stone-400/30 pt-5
          "
        >
          <input type="hidden" name="search" value={result.search} />

          <input type="hidden" name="role" value={result.role} />

          {result.page > 1 && (
            <button
              name="page"
              value={result.page - 1}
              disabled={pending}
              className="underline"
            >
              ← Previous
            </button>
          )}

          <span>
            Page {result.page}
            {pages > 0 && ` of ${pages}`}
          </span>

          {result.page < pages && (
            <button
              name="page"
              value={result.page + 1}
              disabled={pending}
              className="underline"
            >
              Next →
            </button>
          )}
        </form>
      )}

      <p className="mt-5 text-xs opacity-70">
        All dates are displayed in Ghana time.
      </p>
    </section>
  );
}

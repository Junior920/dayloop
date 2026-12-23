"use client";

import { startTransition, useActionState } from "react";
import { manageRole } from "@/app/admin/roleControl";

type State = Awaited<ReturnType<typeof manageRole>>;

// ADMINISTRATOR ACCESS MANAGEMENT

export default function AdminRoleControl({
  id,
  email,
  reload,
}: {
  id: string;
  email: string | null;
  reload: () => void;
}) {
  const [state, submit, pending] = useActionState(
    async (_previous: State, form: FormData) => {
      const next = await manageRole(id, form);

      if (next.saved) {
        startTransition(reload);
      }

      return next;
    },
    {
      controls: null,
      message: "",
      saved: false,
    },
  );

  const c = state.controls;

  const actions: string[] = [];

  if (c && !c.protected) {
    if (c.eligible) {
      actions.push(c.role ? "change" : "grant");
    }

    if (c.role) {
      actions.push("revoke");
    }
  }

  return (
    <div
      className="
        mt-6 grid gap-4
        border-t border-stone-400/30
        pt-5
      "
    >
      <strong className="text-lg">Administrator access</strong>

      {/* LOAD ADMINISTRATOR ROLE */}

      <form action={submit}>
        <input type="hidden" name="action" value="view" />

        <button disabled={pending} className="btn accent">
          {pending ? "Please wait…" : c ? "Refresh role" : "Manage role"}
        </button>
      </form>

      <p role="status" className="font-semibold">
        {state.message}
      </p>

      {c && (
        <div key={c.version} className="grid gap-4 text-sm">
          {/* CURRENT ROLE */}

          <span
            className={`
              w-fit rounded-full
              px-3 py-1 font-semibold capitalize
              ${
                c.role
                  ? "bg-emerald-100 text-emerald-900"
                  : "bg-stone-100 text-stone-700"
              }
            `}
          >
            {c.role?.replace("_", " ") ?? "No administrator role"}
          </span>

          {/* PROTECTED ACCOUNT */}

          {c.protected ? (
            <p>
              Super Admin access is protected. This role cannot be changed or
              revoked here.
            </p>
          ) : (
            !c.eligible && (
              <p>This account cannot receive a new administrator role.</p>
            )
          )}

          {/* ADMINISTRATIVE ACTIONS */}

          {actions.map((action) => {
            const revoke = action === "revoke";

            const title = revoke
              ? "Revoke administrator access"
              : action === "grant"
                ? "Appoint administrator"
                : "Change administrator role";

            return (
              <details key={action}>
                <summary
                  className={
                    "cursor-pointer font-semibold " +
                    (revoke ? "text-red-600" : "text-[#B9165D]")
                  }
                >
                  {title}
                </summary>

                <form
                  action={submit}
                  className="
                    mt-4 rounded-2xl
                    border border-stone-400/30
                    p-5
                  "
                >
                  <input type="hidden" name="action" value={action} />

                  <input type="hidden" name="version" value={c.version} />

                  <fieldset disabled={pending} className="grid min-w-0 gap-4">
                    <strong className="wrap-anywhere">{email ?? id}</strong>

                    {revoke ? (
                      <p>
                        This removes administrator permissions and keeps the
                        user account, businesses and existing records.
                      </p>
                    ) : (
                      <>
                        {/* ROLE SELECTION */}

                        <label className="grid gap-2">
                          New role
                          <select
                            name="role"
                            required
                            defaultValue=""
                            className="
                              w-full rounded-xl
                              border border-stone-400
                              bg-transparent p-3
                            "
                          >
                            <option value="" disabled>
                              Select role
                            </option>

                            {c.role !== "operations" && (
                              <option value="operations">Operations</option>
                            )}

                            {c.role !== "support" && (
                              <option value="support">Support</option>
                            )}

                            {c.role !== "finance" && (
                              <option value="finance">Finance</option>
                            )}
                          </select>
                        </label>

                        {/* ROLE RESPONSIBILITIES */}

                        <div
                          className="
                            grid gap-3 rounded-xl
                            border border-stone-400/30
                            p-4 text-sm
                          "
                        >
                          <p>
                            <strong>Operations</strong>
                            <br />
                            Manage businesses, accounts and suspensions.
                          </p>

                          <p>
                            <strong>Support</strong>
                            <br />
                            View user accounts and customer activity.
                          </p>

                          <p>
                            <strong>Finance</strong>
                            <br />
                            View payment reports, analytics and transactions.
                          </p>
                        </div>
                      </>
                    )}

                    {/* REASON */}

                    <label className="grid gap-2">
                      Reason for this action
                      <textarea
                        name="reason"
                        required
                        minLength={5}
                        maxLength={500}
                        rows={4}
                        placeholder="Explain this administrative decision"
                        className="
                          w-full rounded-xl
                          border border-stone-400
                          bg-transparent p-3
                        "
                      />
                    </label>

                    {/* CONFIRMATION */}

                    <label
                      className="
                        flex items-start gap-3
                        text-sm
                      "
                    >
                      <input
                        type="checkbox"
                        name="confirm"
                        required
                        className="mt-1"
                      />
                      I confirm this action and understand that it will be
                      recorded.
                    </label>

                    <button
                      className="
                        w-fit rounded-full
                        px-5 py-3 font-semibold
                        text-white disabled:opacity-50
                      "
                      style={{
                        backgroundColor: revoke ? "#b91c1c" : "#B9165D",
                      }}
                    >
                      {pending ? "Processing…" : title}
                    </button>
                  </fieldset>
                </form>
              </details>
            );
          })}
        </div>
      )}
    </div>
  );
}

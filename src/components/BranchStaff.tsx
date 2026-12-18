import { revalidatePath } from "next/cache";
import { client } from "@/lib/auth";
import StaffForm from "./StaffForm";

type Props = {
  shop?: string;

  branches?: {
    id: string;
    name: string;
  }[];
};

type Entry = {
  id: string;
  branch_id: string;
  shop: string;
  branch: string;
  job: string;
  email: string;
  pending: boolean;
};

// MANAGE STAFF

async function save(_previous: string, form: FormData) {
  "use server";

  const db = await client(true);

  const { data, error } = await db.rpc("staff_change", {
    p_action: form.get("actionType"),
    p_branch: form.get("branch"),
    p_job: form.get("job"),
    p_email: form.get("email"),
    p_id: form.get("entry"),
  });

  revalidatePath("/account");
  revalidatePath("/dashboard");

  if (error) {
    return "Update unconfirmed. Refresh to check.";
  }

  if (!data) {
    return "Check the email, role or invitation and try again.";
  }

  return "Saved.";
}

// BRANCH STAFF MANAGEMENT

export default async function BranchStaff({ shop, branches = [] }: Props) {
  const db = await client();

  const { data, error } = await db.rpc("staff_list", {
    p_shop: shop ?? null,
  });

  if (error) {
    return <p role="alert">Could not load branch staff.</p>;
  }

  const entries: Entry[] = data ?? [];

  if (!shop && !entries.length) {
    return null;
  }

  return (
    <section
      className="
        my-5 grid gap-4
        rounded-2xl border
        border-current/20 p-4
      "
    >
      <h3>{shop ? "Branch staff" : "My branch roles"}</h3>

      {/* BRANCH DESK ACCESS */}

      {!shop && entries.some((row) => !row.pending) && (
        <a className="btn accent" href="/branch">
          Open branch desk →
        </a>
      )}

      {/* OWNER INVITATION FORM */}

      {shop && branches.length > 0 && (
        <StaffForm save={save}>
          <label>
            Branch
            <select
              name="branch"
              required
              className="
                block w-full
                rounded-xl border p-3
              "
            >
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Role
            <select
              name="job"
              required
              className="
                block w-full
                rounded-xl border p-3
              "
            >
              <option value="receptionist">Receptionist</option>

              <option value="manager">Branch manager</option>
            </select>
          </label>

          <label>
            Dayloop email
            <input
              type="email"
              name="email"
              required
              maxLength={254}
              className="
                block w-full
                rounded-xl border p-3
              "
            />
          </label>

          <p>Appears in My account for 48 hours. No email is sent.</p>

          <button name="actionType" value="invite" className="btn accent">
            Invite staff
          </button>
        </StaffForm>
      )}

      {/* ACTIVE STAFF AND INVITATIONS */}

      {entries.map((entry) => (
        <div
          key={[entry.branch_id, entry.job, entry.id].join("-")}
          className="
            grid gap-2
            border-t border-current/20
            pt-3
          "
        >
          <strong>
            {entry.shop}
            {" · "}
            {entry.branch}
          </strong>

          <p className="wrap-anywhere">
            {entry.email}
            {" · "}
            {entry.job}
            {" · "}
            {entry.pending ? "Invited" : "Active"}
          </p>

          {(shop || entry.pending) && (
            <StaffForm save={save}>
              <input type="hidden" name="entry" value={entry.id} />

              <input type="hidden" name="branch" value={entry.branch_id} />

              <input type="hidden" name="job" value={entry.job} />

              {shop ? (
                <details>
                  <summary className="cursor-pointer">
                    {entry.pending ? "Cancel invitation" : "Remove role"}
                  </summary>

                  <button
                    name="actionType"
                    value={entry.pending ? "cancel" : "remove"}
                    className="btn outline"
                  >
                    Confirm
                  </button>
                </details>
              ) : (
                <>
                  <button
                    name="actionType"
                    value="accept"
                    className="btn accent"
                  >
                    Accept
                  </button>

                  <button
                    name="actionType"
                    value="decline"
                    className="btn outline"
                  >
                    Decline
                  </button>
                </>
              )}
            </StaffForm>
          )}
        </div>
      ))}
    </section>
  );
}

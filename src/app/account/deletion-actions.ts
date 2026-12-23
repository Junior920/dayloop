"use server";

import { client } from "@/lib/auth";

export async function checkAccountDeletion() {
  try {
    const db = await client();
    const { data: { user } } = await db.auth.getUser();

    if (!user) {
      return {
        eligible: false,
        blockers: ["Your session expired. Please sign in again."],
      };
    }

    const { data, error } = await db.rpc(
      "account_deletion_eligibility"
    );

    if (error || !data) {
      return {
        eligible: false,
        blockers: ["Unable to check your account. Please try again."],
      };
    }

    const blockers: string[] = [];

    if (data.owned_businesses > 0)
      blockers.push("Resolve ownership of your businesses.");

    if (data.active_appointments > 0)
      blockers.push("Resolve your active appointments.");

    if (data.active_tickets > 0)
      blockers.push("Resolve your active queue tickets.");

    if (data.staff_roles > 0)
      blockers.push("Resolve your business staff memberships.");

    if (data.administrator)
      blockers.push("Your administrative access must be resolved.");

    if (data.owned_files > 0)
      blockers.push("Your uploaded files must be resolved.");

    if (data.eligible !== true && blockers.length === 0)
      blockers.push("Your account requires further review.");

    return {
      eligible: data.eligible === true && blockers.length === 0,
      blockers,
    };
  } catch {
    return {
      eligible: false,
      blockers: ["Something went wrong. Please try again."],
    };
  }
}

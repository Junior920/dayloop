"use server";

import { revalidatePath } from "next/cache";
import { client } from "@/lib/auth";

type Entry = {
  id: string;
  started_at: string;
  ends_at: string | null;
  reason: string;
  lifted_at: string | null;
  lift_reason: string | null;
  status: "Suspended" | "Expired" | "Reactivated";
};

type State = {
  controls: {
    active: boolean;
    version: string;
    history: Entry[];
  } | null;
  message: string;
};

// BUSINESS SUSPENSION AND REACTIVATION

export async function businessControl(
  business: string,
  _previous: State,
  form: FormData,
): Promise<State> {
  const fail = (message: string) => ({
    controls: null,
    message,
  });

  const action = form.get("action");
  const days = String(form.get("days") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  const version = form.get("version");

  // VALIDATE ACTION

  if (action !== "view" && action !== "suspend" && action !== "lift") {
    return fail("Invalid action. Reload controls.");
  }

  // VALIDATE ADMINISTRATIVE CHANGES

  if (
    action !== "view" &&
    (typeof version !== "string" ||
      !version ||
      form.get("confirm") !== "on" ||
      reason.length < 5 ||
      reason.length > 500 ||
      (action === "suspend" &&
        !["0", "1", "3", "7", "30", "90"].includes(days)))
  ) {
    return fail(
      "Reload controls and check the duration, reason and confirmation.",
    );
  }

  try {
    const db = await client(true);

    const { data, error } = await db.rpc("admin_business_control", {
      p_business: business,
      p_action: action,
      p_days: action === "suspend" ? Number(days) : null,
      p_reason: action === "view" ? null : reason,
      p_version: action === "view" ? null : version,
    });

    // HANDLE OUTDATED ACTIONS

    if (error?.code === "DL004") {
      return fail("The business changed. Reload controls before continuing.");
    }

    if (error?.code === "42501") {
      return fail("Platform administrator access required.");
    }

    if (
      error ||
      typeof data?.active !== "boolean" ||
      typeof data.version !== "string" ||
      !Array.isArray(data.history)
    ) {
      return fail("Unable to confirm status. Reload controls before retrying.");
    }

    // REFRESH AFFECTED PAGES

    if (action !== "view") {
      for (const path of [
        "/admin",
        "/discover",
        "/dashboard",
        "/bookings",
        "/queue",
        "/branch",
      ]) {
        revalidatePath(path);
      }
    }

    return {
      controls: data,
      message:
        action === "view"
          ? ""
          : action === "suspend"
            ? "Business suspended."
            : "Business reactivated.",
    };
  } catch {
    return fail("Connection interrupted. Reload controls to check the result.");
  }
}

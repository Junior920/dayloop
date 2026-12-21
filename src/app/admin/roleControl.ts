"use server";

import { client } from "@/lib/auth";
import { revalidatePath } from "next/cache";

// ADMINISTRATOR ROLE CONTROLS

type Controls = {
  role: "super_admin" | "operations" | "support" | "finance" | null;

  eligible: boolean;
  protected: boolean;
  version: string;
};

// MANAGE ADMINISTRATOR ACCESS

export async function manageRole(account: string, form: FormData) {
  const fail = (message: string) => ({
    controls: null,
    message,
    saved: false,
  });

  const action = String(form.get("action"));

  const role = String(form.get("role") ?? "");

  const reason = String(form.get("reason") ?? "").trim();

  const version = String(form.get("version") ?? "");

  const write = action !== "view";

  // VALIDATE ACTION

  if (!["view", "grant", "change", "revoke"].includes(action)) {
    return fail("Invalid action.");
  }

  // VALIDATE ROLE CHANGES

  if (
    write &&
    (!version ||
      form.get("confirm") !== "on" ||
      reason.length < 5 ||
      reason.length > 500 ||
      (action !== "revoke" &&
        !["operations", "support", "finance"].includes(role)))
  ) {
    return fail("Check the role, reason and confirmation. Refresh controls.");
  }

  try {
    const db = await client(true);

    const { data, error } = await db.rpc("admin_role_control", {
      p_account: account,
      p_action: action,

      p_role: write && action !== "revoke" ? role : null,

      p_reason: write ? reason : null,

      p_version: write ? version : null,
    });

    // HANDLE ACCESS RESTRICTIONS

    if (error?.code === "42501") {
      return fail("Access denied or account ineligible.");
    }

    if (error?.code === "DL004") {
      return fail("Account changed. Refresh controls.");
    }

    if (
      error ||
      typeof data?.version !== "string" ||
      typeof data.protected !== "boolean" ||
      typeof data.eligible !== "boolean"
    ) {
      return fail("Could not confirm access. Refresh before retrying.");
    }

    if (write) {
      revalidatePath("/admin");
    }

    return {
      controls: data as Controls,

      saved: write,

      message: !write
        ? ""
        : action === "revoke"
          ? "Administrator access revoked."
          : "Administrator role saved.",
    };
  } catch {
    return fail("Connection interrupted. Refresh controls before retrying.");
  }
}

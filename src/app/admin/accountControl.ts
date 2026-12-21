"use server";

import { client } from "@/lib/auth";
import { revalidatePath } from "next/cache";

type History = {
  id: string;
  started_at: string;
  ends_at: string | null;
  suspended_by: string;
  reason: string;
  lifted_at: string | null;
  lifted_by: string | null;
  lift_reason: string | null;
};

type AccountControl = {
  protected: boolean;
  active: boolean;
  version: string;
  history: History[];
};

type Result = {
  account: AccountControl | null;
  message: string;
};

export async function manageAccount(
  accountId: string,
  _previous: Result,
  form: FormData,
): Promise<Result> {
  const failure = {
    account: null,
    message: "Couldn’t confirm account status. Refresh before retrying.",
  };

  if (
    typeof accountId !== "string" ||
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(accountId)
  ) {
    return failure;
  }

  const action = String(form.get("action") ?? "");

  if (!["view", "suspend", "lift"].includes(action)) {
    return failure;
  }

  const db = await client(true);

  let message = "";

  if (action !== "view") {
    const reason = String(form.get("reason") ?? "").trim();

    const duration = String(form.get("days") ?? "");

    const version = String(form.get("version") ?? "");

    if (
      reason.length < 5 ||
      reason.length > 500 ||
      form.get("confirm") !== "on" ||
      !version
    ) {
      return {
        account: null,
        message: "Provide a valid reason and confirmation.",
      };
    }

    if (
      action === "suspend" &&
      !["0", "1", "3", "7", "30", "90"].includes(duration)
    ) {
      return failure;
    }

    const { data, error } = await db.rpc("admin_account_control", {
      p_account: accountId,
      p_action: action,
      p_days: action === "suspend" ? Number(duration) : null,
      p_reason: reason,
      p_version: version,
    });

    if (error?.code === "DL004") {
      return {
        account: null,
        message: "Account status changed. Reload the controls.",
      };
    }

    if (error?.code === "42501") {
      return {
        account: null,
        message: "This action is not permitted.",
      };
    }

    if (error || data?.saved !== true) {
      return failure;
    }

    message =
      action === "suspend"
        ? "Account suspended successfully."
        : "Account reactivated successfully.";

    revalidatePath("/admin");
  }

  // LOAD UPDATED ACCOUNT STATUS

  const { data, error } = await db.rpc("admin_account_control", {
    p_account: accountId,
    p_action: "view",
  });

  if (error || !data) {
    return {
      account: null,
      message: message
        ? `${message} Reload to view the latest status.`
        : failure.message,
    };
  }

  return {
    account: data as AccountControl,
    message,
  };
}

"use server";

import { client } from "@/lib/auth";

export async function loadCustomerActivity(customer: string) {
  if (
    typeof customer !== "string" ||
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(customer)
  ) {
    return {
      records: [],
      error: true,
    };
  }

  const db = await client();

  const { data, error } = await db.rpc("admin_customer_activity", {
    p_customer: customer,
  });

  return {
    records: error || !Array.isArray(data) ? [] : data,
    error: Boolean(error),
  };
}

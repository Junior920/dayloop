import "server-only";
import { createClient } from "@supabase/supabase-js";

// VALIDATE TEST ENVIRONMENT

export function testKey() {
  const key = process.env.PAYSTACK_SECRET_KEY;

  return process.env.NODE_ENV === "development" &&
    process.env.PAYSTACK_MODE === "test" &&
    key?.startsWith("sk_test_")
    ? key
    : null;
}

// VERIFY AND RECORD TEST PAYMENT

export async function settleTest(
  ref: string,
  actor: {
    shop: string;
    owner: string;
  } | null,
) {
  const key = testKey();

  const url = process.env.SUPABASE_URL;

  const secret = process.env.SUPABASE_BILLING_SECRET;

  if (!key || !url || !secret?.startsWith("sb_secret_")) {
    throw Error("Config");
  }

  // VALIDATE REFERENCE

  if (
    typeof ref !== "string" ||
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(ref)
  ) {
    return null;
  }

  const db = createClient(url, secret, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  // LOAD ORIGINAL CHECKOUT

  const { data: order, error } = await db
    .from("test_checkouts")
    .select(
      "reference,business_id,owner_id,plan_code,billing_cycle,amount_pesewas,currency",
    )
    .eq("reference", ref)
    .maybeSingle();

  if (error) {
    throw Error("Lookup failed");
  }

  if (
    !order ||
    (actor &&
      (actor.shop !== order.business_id || actor.owner !== order.owner_id))
  ) {
    return null;
  }

  // VERIFY WITH PAYSTACK

  const res = await fetch("https://api.paystack.co/transaction/verify/" + ref, {
    headers: {
      Authorization: "Bearer " + key,
    },

    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw Error("Verification failed");
  }

  const result = await res.json();

  const tx = result?.data;

  // VALIDATE PAYMENT DETAILS

  if (
    !tx ||
    result.status !== true ||
    tx.status !== "success" ||
    tx.domain !== "test" ||
    tx.reference !== order.reference ||
    tx.currency !== "GHS" ||
    order.currency !== "GHS" ||
    !Number.isSafeInteger(tx.amount) ||
    tx.amount <= 0 ||
    tx.amount !== order.amount_pesewas ||
    !Number.isSafeInteger(tx.id) ||
    tx.id <= 0 ||
    typeof tx.paid_at !== "string" ||
    !Number.isFinite(Date.parse(tx.paid_at))
  ) {
    throw Error("Unverified");
  }

  // RECORD PAYMENT ONCE

  const saved = await db.rpc("record_test_payment", {
    p_ref: order.reference,
    p_owner: order.owner_id,
    p_shop: order.business_id,
    p_tx: String(tx.id),
    p_amount: tx.amount,
    p_paid: tx.paid_at,
  });

  if (saved.error || !saved.data?.ends) {
    throw Error("Recording failed");
  }

  return {
    order,
    ends: saved.data.ends,
    repeat: saved.data.repeat,
  };
}

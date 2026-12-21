import { refresh } from "next/cache";
import { client } from "@/lib/auth";
import { settleTest, TestPaymentStatus } from "@/lib/testPayment";
import RecordTest from "./RecordTest";

// AUTOMATIC PAYMENT RECORDING

async function save(shop: string, ref: string) {
  "use server";

  const failure = "Payment unconfirmed. Refresh to retry without paying again.";

  try {
    const db = await client();

    const {
      data: { user },
    } = await db.auth.getUser();

    if (!user) return failure;

    // CHECK ACCOUNT RESTRICTIONS

    const { data: suspended, error: suspensionError } = await db.rpc(
      "my_account_suspended",
    );

    if (
      suspended === true ||
      (suspensionError?.code === "PT403" &&
        suspensionError.message === "DAYLOOP_ACCOUNT_SUSPENDED")
    ) {
      return "Your account is suspended.";
    }

    if (suspensionError || suspended !== false) {
      return "Couldn’t verify account access. Try again later.";
    }

    // VERIFY CURRENT BUSINESS OWNERSHIP

    const { data: business, error: businessError } = await db
      .from("businesses")
      .select("id")
      .eq("id", shop)
      .eq("owner_id", user.id)
      .maybeSingle();

    if (businessError || !business) {
      return "Business access unavailable.";
    }

    // VERIFY TEST PAYMENT

    const result = await settleTest(ref, {
      shop,
      owner: user.id,
    });

    if (!result) return failure;

    const { order, ends, repeat } = result;

    refresh();

    const date = new Date(ends).toLocaleString("en-GB", {
      timeZone: "Africa/Accra",
      dateStyle: "medium",
      timeStyle: "short",
    });

    return (
      (repeat ? "Already recorded. " : "Test payment recorded. ") +
      order.plan_code +
      " · " +
      order.billing_cycle +
      " · GH₵" +
      (order.amount_pesewas / 100).toFixed(2) +
      ". Test period ends " +
      date +
      " Ghana time."
    );
  } catch (error) {
    if (error instanceof TestPaymentStatus) {
      return error.message;
    }

    return failure;
  }
}

// PAYMENT RESULT

export default function VerifyTestPayment({
  shop,
  reference,
}: {
  shop: string;
  reference?: string;
}) {
  if (typeof reference !== "string") {
    return <p>Missing checkout reference.</p>;
  }

  return (
    <section
      className="
        mb-5 rounded-2xl
        border border-stone-400/30
        p-5
      "
    >
      <strong>Paystack test checkout</strong>

      <RecordTest
        key={shop + reference}
        saveAction={save.bind(null, shop, reference)}
      />

      <p>Your actual subscription and trial stay unchanged.</p>
    </section>
  );
}

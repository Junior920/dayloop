import { client } from "@/lib/auth";
import { redirect } from "next/navigation";

type Props = {
  shop: string;
  plan: string;
  monthly: number | null;
  annual: number | null;
};

// INITIALISE PAYSTACK CHECKOUT

async function checkout(p: Props, form: FormData) {
  "use server";

  const key = process.env.PAYSTACK_SECRET_KEY;

  const path =
    "/dashboard?view=subscription&shop=" + encodeURIComponent(p.shop);

  // ENFORCE DEVELOPMENT AND TEST MODE

  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PAYSTACK_MODE !== "test" ||
    !key?.startsWith("sk_test_")
  ) {
    redirect(path + "&checkout=config");
  }

  // SELECT BILLING PERIOD

  const cycle = form.get("cycle");

  const expected =
    cycle === "monthly" ? p.monthly : cycle === "annual" ? p.annual : null;

  if (!expected) {
    redirect(path + "&checkout=failed");
  }

  // VERIFY SIGNED-IN OWNER

  const db = await client(true);

  const {
    data: { user },
  } = await db.auth.getUser();

  if (!user?.email) {
    redirect("/sign-in");
  }

  // PREPARE DATABASE TRANSACTION

  const { data, error } = await db.rpc("prepare_test_checkout", {
    p_business: p.shop,
    p_plan: p.plan,
    p_cycle: cycle,
    p_expected: expected,
  });

  if (data?.busy) {
    redirect(path + "&checkout=busy");
  }

  if (
    error ||
    !data?.reference ||
    data.owner !== user.id ||
    data.amount !== expected ||
    !Number.isSafeInteger(data.amount)
  ) {
    redirect(path + "&checkout=failed");
  }

  // CONTACT PAYSTACK

  let target = "";

  try {
    const response = await fetch(
      "https://api.paystack.co/transaction/initialize",
      {
        method: "POST",

        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          email: user.email,

          amount: String(data.amount),

          currency: "GHS",

          reference: data.reference,

          channels: ["card", "mobile_money"],

          callback_url: "http://localhost:3000" + path + "&checkout=returned",
        }),

        redirect: "error",

        signal: AbortSignal.timeout(15000),
      },
    );

    const result = await response.json();

    // VALIDATE PAYSTACK RESPONSE

    if (
      response.ok &&
      result.status === true &&
      result.data?.reference === data.reference
    ) {
      const url = new URL(result.data.authorization_url);

      if (
        url.origin === "https://checkout.paystack.com" &&
        !url.username &&
        !url.password
      ) {
        target = url.href;
      }
    }
  } catch {
    target = "";
  }

  // OPEN PAYSTACK CHECKOUT

  redirect(target || path + "&checkout=failed");
}

// CHECKOUT BUTTONS

export default function TestCheckout(p: Props) {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PAYSTACK_MODE !== "test"
  ) {
    return null;
  }

  return (
    <form action={checkout.bind(null, p)} className="mt-3 flex flex-wrap gap-2">
      {p.monthly != null && p.monthly > 0 && (
        <button className="btn" name="cycle" value="monthly">
          Test monthly checkout
        </button>
      )}

      {p.annual != null && p.annual > 0 && (
        <button className="btn" name="cycle" value="annual">
          Test annual checkout
        </button>
      )}
    </form>
  );
}

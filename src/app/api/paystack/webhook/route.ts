import { createHmac, timingSafeEqual } from "node:crypto";

import { settleTest, testKey } from "@/lib/testPayment";

export const runtime = "nodejs";

// VERIFY PAYSTACK WEBHOOK SIGNATURE

function valid(headers: Headers, raw: Buffer, key: string) {
  const secret = process.env.PAYSTACK_WEBHOOK_SECRET;

  const matches = (hex: string, expected: Buffer) =>
    /^[0-9a-f]{128}$/.test(hex) &&
    timingSafeEqual(Buffer.from(hex, "hex"), expected);

  // EXISTING PAYSTACK SIGNATURE FORMAT

  if (!secret) {
    const hash = createHmac("sha512", key).update(raw).digest();

    return matches(headers.get("x-paystack-signature") ?? "", hash);
  }

  // TIMESTAMPED WEBHOOK SIGNATURE

  const parts = (headers.get("paystack-signature") ?? "")
    .split(",")
    .map((s) => s.trim());

  const t = parts.find((s) => s.startsWith("t="))?.slice(2);

  if (
    !t ||
    !/^\d+$/.test(t) ||
    Math.abs(Math.floor(Date.now() / 1000) - Number(t)) > 300
  ) {
    return false;
  }

  const hash = createHmac("sha512", secret)
    .update(t + ".")
    .update(raw)
    .digest();

  return parts.some(
    (s) =>
      /^v1=whk_[^:]+:/.test(s) && matches(s.slice(s.indexOf(":") + 1), hash),
  );
}

// RECEIVE PAYSTACK EVENTS

export async function POST(req: Request) {
  const key = testKey();

  if (!key) {
    return new Response(null, {
      status: 404,
    });
  }

  const raw = Buffer.from(await req.arrayBuffer());

  if (!valid(req.headers, raw, key)) {
    return new Response(null, {
      status: 401,
    });
  }

  try {
    const event = JSON.parse(raw.toString("utf8"));

    if (event?.event === "charge.success" && event.data?.domain === "test") {
      await settleTest(event.data.reference, null);
    }

    return new Response("OK");
  } catch {
    return new Response(null, {
      status: 503,
    });
  }
}

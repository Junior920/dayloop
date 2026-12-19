import * as wp from "web-push";
import { createClient } from "@supabase/supabase-js";
import { setTimeout as sleep } from "node:timers/promises";

const webpush = wp.default ?? wp;

const env = process.env;

// DATABASE CONNECTION

const db = createClient(env.SUPABASE_URL, env.PUSH_SECRET_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

// WEB PUSH CONFIGURATION

webpush.setVapidDetails(
  env.VAPID_SUBJECT,
  env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
  env.VAPID_PRIVATE_KEY,
);

// SUPPORTED PUSH PROVIDERS

const allowed =
  /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com)\/[A-Za-z0-9_:/=-]+$/;

// SEND NOTIFICATION

async function send({ device, url, notice }) {
  if (!allowed.test(url)) return;

  let expired = false;

  try {
    await webpush.sendNotification({ endpoint: url }, null, {
      TTL: 60,
      urgency: "high",
      timeout: 10000,
    });
  } catch (err) {
    expired = [404, 410].includes(err.statusCode);

    if (!expired) {
      console.warn("Push failed", err.statusCode ?? "Connection error");

      return;
    }
  }

  // REMOVE EXPIRED DEVICES OR RECORD DELIVERY

  const table = db.from("push_devices");

  const query = expired
    ? table.delete()
    : table.update({
        sent_through: notice,
        retry_at: new Date().toISOString(),
      });

  const { error } = await query
    .eq("device_id", device)
    .lt("sent_through", notice);

  if (error) {
    console.warn("Delivery update failed", error.code);
  } else {
    console.log(expired ? "Expired device removed" : "Push accepted");
  }
}

// BACKGROUND MONITOR

console.log("Dayloop sender starting");

let ready = false;

while (true) {
  try {
    const { data, error } = await db.rpc("claim_push");

    if (error) {
      console.warn("Database error", error.code);
    } else {
      if (!ready) {
        console.log("Connected. Waiting for new alerts.");
      }

      ready = true;

      await Promise.all(data.map(send));
    }
  } catch {
    console.warn("Sender interrupted. Retrying.");
  }

  await sleep(10000);
}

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

// SEND PERSONALISED NOTIFICATION

async function send({
  device,
  url,
  notice,
  p256dh,
  auth_key,
  heading,
  code,
  target,
}) {
  if (!allowed.test(url)) return;

  const subscription = {
    endpoint: url,
    keys: {
      p256dh,
      auth: auth_key,
    },
  };

  const payload = JSON.stringify({
    heading,
    code,
    target,
  });

  let expired = false;

  try {
    await webpush.sendNotification(subscription, payload, {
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

  // UPDATE DELIVERY RECORD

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
    console.warn("Delivery update failed", error.code || error.message);
  } else {
    console.log(expired ? "Expired device removed" : "Push accepted");
  }
}

// BACKGROUND MONITOR

// AUTOMATIC SUBSCRIPTION REMINDERS

let nextCheck = 0;

async function checkReminders() {
  if (Date.now() < nextCheck) return;

  nextCheck = Date.now() + 60000;

  try {
    const { data, error } = await db.rpc("send_subscription_reminders");

    if (error) throw error;

    console.log("Subscription reminders created", data);

    nextCheck = Date.now() + 3600000;
  } catch {
    console.warn("Subscription reminder check failed. Retrying in one minute.");
  }
}

console.log("Dayloop notification sender starting");

let ready = false;

while (true) {
  void checkReminders();
  let delay = 10000;

  try {
    const { data, error } = await db.rpc("claim_push_links");

    if (error) {
      console.warn("Database error", error.code || error.message);
    } else {
      if (!ready) {
        console.log("Connected. Waiting for new alerts.");
      }

      ready = true;

      await Promise.all(data.map(send));

      // CHECK FOR ADDITIONAL PENDING NOTIFICATIONS

      if (data.length) {
        delay = 1000;
      }
    }
  } catch {
    console.warn("Sender interrupted. Retrying.");
  }

  await sleep(delay);
}

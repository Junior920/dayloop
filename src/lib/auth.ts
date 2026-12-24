import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export const url = process.env.SUPABASE_URL;
export const key = process.env.SUPABASE_PUBLISHABLE_KEY;
export const callback =
  (process.env.DAYLOOP_ORIGIN || "http://localhost:3000") + "/auth/callback";

export async function client(writable = false) {
  if (!url || !key) throw new Error("Configure Dayloop first");
  const store = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(values) {
        // Page requests refresh through proxy.ts. Only actions and routes write here.
        if (writable)
          for (const { name, value, options } of values)
            store.set(name, value, options);
      },
    },
  });
}
export const currentUser = cache(async () => {
  if (!url || !key) return null;
  const supabase = await client();
  return (await supabase.auth.getUser()).data.user;
});

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// SESSION REFRESH AND ACCOUNT RESTRICTIONS

export async function proxy(request: NextRequest) {
  const url = process.env.SUPABASE_URL;

  const key = process.env.SUPABASE_PUBLISHABLE_KEY;

  let response = NextResponse.next({ request });

  if (url && key && request.method === "GET") {
    const db = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),

        setAll(values) {
          for (const { name, value } of values) {
            request.cookies.set(name, value);
          }

          response = NextResponse.next({ request });

          for (const { name, value, options } of values) {
            response.cookies.set(name, value, options);
          }
        },
      },
    });

    // VERIFY SIGNED-IN USER

    const {
      data: { user },
    } = await db.auth.getUser();

    // CHECK ACCOUNT RESTRICTIONS

    if (user && request.nextUrl.pathname !== "/suspended") {
      const { data, error } = await db.rpc("my_account_suspended");

      const suspended =
        data === true ||
        (error?.code === "PT403" &&
          error.message === "DAYLOOP_ACCOUNT_SUSPENDED");

      const unavailable = !suspended && (Boolean(error) || data !== false);

      if (suspended || unavailable) {
        const destination = request.nextUrl.clone();

        destination.pathname = "/suspended";
        destination.search = "";

        const restricted = NextResponse.redirect(destination);

        // PRESERVE REFRESHED SESSION COOKIES

        for (const cookie of response.cookies.getAll()) {
          restricted.cookies.set(cookie);
        }

        restricted.headers.set("Cache-Control", "private, no-store");

        return restricted;
      }
    }
  }

  response.headers.set("Cache-Control", "private, no-store");

  return response;
}

// PROTECTED APPLICATION ROUTES

export const config = {
  matcher: [
    "/branch",
    "/queue",
    "/bookings",
    "/discover",
    "/account",
    "/sign-in",
    "/dashboard",
    "/admin/:path*",
    "/suspended",
  ],
};

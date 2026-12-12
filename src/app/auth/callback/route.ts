import { NextResponse } from "next/server";
import { client } from "@/lib/auth";
export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  let destination = "/sign-in?error=link";
  if (code) {
    try {
      const { auth } = await client(true);
      const { error } = await auth.exchangeCodeForSession(code);
      if (!error) destination = "/account";
    } catch {
      destination = "/sign-in?error=link";
    }
  }
  return new NextResponse(null, {
    status: 303,
    headers: {
      Location: destination,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

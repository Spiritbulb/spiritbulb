// app/go/bookshare/route.ts
// Bookshare's "Sign in" lands here. Signed in: hand the session to Bookshare through a one-time
// ticket (the same rail as /go/mcloud). Signed out: our login first, then back through here.
import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, getSession } from "@/lib/auth/session";
import { requestBookshareHandoff } from "@/lib/auth/bookshare-client";

export async function GET(req: NextRequest) {
  const to = req.nextUrl.searchParams.get("to") ?? "/me";
  const session = await getSession((await cookies()).get(SESSION_COOKIE)?.value);

  if (!session) {
    const loginUrl = new URL("/login", req.nextUrl.origin);
    loginUrl.searchParams.set("next", `/go/bookshare?to=${encodeURIComponent(to)}`);
    return NextResponse.redirect(loginUrl);
  }

  const handoff = await requestBookshareHandoff(
    { accessToken: session.data.accessToken, refreshToken: session.data.refreshToken },
    to,
  );
  if (!handoff.ok || !handoff.url) {
    console.error("[handoff] /go/bookshare failed", { to, error: handoff.error ?? null });
    // /login would bounce a signed-in person straight back here, forever.
    const failed = new URL("/handoff-failed", req.nextUrl.origin);
    failed.searchParams.set("app", "bookshare");
    return NextResponse.redirect(failed);
  }
  return NextResponse.redirect(handoff.url);
}

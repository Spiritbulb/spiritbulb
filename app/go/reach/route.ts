// app/go/reach/route.ts
// Entry point for the Reach app's in-app browser: /go/reach?challenge=<c>.
// Reach always gets its own fresh sign-in, so this never reads (or writes) the sb_session
// cookie: a shared browser session would share one rotating refresh token with the app.
import { NextResponse, type NextRequest } from "next/server";
import { isValidChallenge, reachCallbackUrl } from "@/lib/auth/reach-handoff";

export async function GET(req: NextRequest) {
  const challenge = req.nextUrl.searchParams.get("challenge");
  if (!isValidChallenge(challenge)) {
    return NextResponse.redirect(reachCallbackUrl({ error: "bad_request" }), 302);
  }
  const loginUrl = new URL("/login", req.nextUrl.origin);
  loginUrl.searchParams.set("app", "reach");
  loginUrl.searchParams.set("challenge", challenge);
  return NextResponse.redirect(loginUrl, 302);
}

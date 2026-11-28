// app/go/mcloud/route.ts
import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, getSession } from "@/lib/auth/session";
import { mcloudEnvFrom, requestHandoff } from "@/lib/auth/mcloud-client";

export async function GET(req: NextRequest) {
  const to = req.nextUrl.searchParams.get("to") ?? "/";
  // env=staging comes from staging.mcloud.co.ke's login link. Every hop below keeps it, so the
  // person ends up back on staging rather than production.
  const env = mcloudEnvFrom(req.nextUrl.searchParams.get("env"));
  const envQuery = env === "staging" ? "&env=staging" : "";
  const session = await getSession((await cookies()).get(SESSION_COOKIE)?.value);

  if (!session) {
    // Send them to OUR login, remembering to come back through this same
    // handoff route once they're signed in, not MCloud's own login anymore.
    const loginUrl = new URL("/login", req.nextUrl.origin);
    loginUrl.searchParams.set(
      "next",
      `/go/mcloud?to=${encodeURIComponent(to)}${envQuery}`
    );
    return NextResponse.redirect(loginUrl);
  }

  const handoff = await requestHandoff(
    { accessToken: session.data.accessToken, refreshToken: session.data.refreshToken },
    to,
    env,
  );
  if (!handoff.ok || !handoff.url) {
    console.error("[handoff] /go/mcloud failed", { to, error: handoff.error ?? null });
    // Signed in, but MCloud refused the handoff. /login would bounce a signed-in user
    // straight back here, forever, so stop on a page that says so.
    const failed = new URL("/handoff-failed", req.nextUrl.origin);
    if (env === "staging") failed.searchParams.set("env", "staging");
    return NextResponse.redirect(failed);
  }
  return NextResponse.redirect(handoff.url);
}
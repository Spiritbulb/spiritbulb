// app/api/auth/google/start/route.ts
// Redirects to WorkOS, which then redirects to Google itself. Your app never
// talks to accounts.google.com directly — WorkOS is the middleman that later
// lets you exchange the returned `code` for a real session.
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import { WorkOS } from "@workos-inc/node";
import { safeNext } from "@/lib/auth/intent";
import { readAppMode, reachCallbackUrl } from "@/lib/auth/reach-handoff";

const workos = new WorkOS(process.env.WORKOS_API_KEY!);

export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  const params = req.nextUrl.searchParams;
  const appMode = readAppMode(params);
  // app=reach with a bad challenge: back to the app, never into a web sign-in.
  if (params.get("app") === "reach" && !appMode) {
    return NextResponse.redirect(reachCallbackUrl({ error: "bad_request" }), 302);
  }
  const state = crypto.randomBytes(16).toString("base64url");

  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";

  cookieStore.set("g_oauth_state", state, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });
  cookieStore.set("g_oauth_next", next, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });

  // App mode rides in its own cookie. Without it, drop any stale one so a web sign-in can never
  // be mistaken for a Reach hand-off.
  if (appMode) {
    cookieStore.set("g_oauth_app", `reach:${appMode.challenge}`, {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      maxAge: 600,
      path: "/",
    });
  } else {
    cookieStore.delete("g_oauth_app");
  }

  const authorizationUrl = workos.userManagement.getAuthorizationUrl({
    provider: "GoogleOAuth",
    clientId: process.env.WORKOS_CLIENT_ID!,
    redirectUri: `${req.nextUrl.origin}/api/auth/google/callback`,
    state,
    // App mode always shows Google's account chooser. Another app that registers reach:// could
    // open this URL with its own challenge; a visible choice stops a one-account phone from
    // passing through silently.
    ...(appMode ? { providerQueryParams: { prompt: "select_account" } } : {}),
  });

  return NextResponse.redirect(authorizationUrl);
}


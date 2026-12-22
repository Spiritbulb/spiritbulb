// app/go/reach/route.ts
// Two callers share this URL:
// - The Reach app's in-app browser: /go/reach?challenge=<c>. Reach always gets its own fresh
//   sign-in, so this never reads (or writes) the sb_session cookie: a shared browser session
//   would share one rotating refresh token with the app.
// - People given the bare link (no challenge at all): they go to the Reach web app's sign-in
//   on MCloud Storefronts. They get a tiny page instead of a 302 so that link previews
//   (WhatsApp, X, Slack) show Reach's card: crawlers read its tags, browsers move on at once.
import { NextResponse, type NextRequest } from "next/server";
import { isValidChallenge, reachCallbackUrl } from "@/lib/auth/reach-handoff";
import { reachWebPage } from "@/lib/reach-web";

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  if (!params.has("challenge")) {
    return new NextResponse(reachWebPage(), {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "public, max-age=300, s-maxage=3600",
      },
    });
  }

  const challenge = params.get("challenge");
  if (!isValidChallenge(challenge)) {
    return NextResponse.redirect(reachCallbackUrl({ error: "bad_request" }), 302);
  }
  const loginUrl = new URL("/login", req.nextUrl.origin);
  loginUrl.searchParams.set("app", "reach");
  loginUrl.searchParams.set("challenge", challenge);
  return NextResponse.redirect(loginUrl, 302);
}

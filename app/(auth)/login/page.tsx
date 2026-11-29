// app/login/page.tsx
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession, SESSION_COOKIE, writeSession } from "@/lib/auth/session";
import { safeNext } from "@/lib/auth/intent";
import { readAppMode, reachCallbackUrl } from "@/lib/auth/reach-handoff";
import LoginClient from "./login-client";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; app?: string; challenge?: string }>;
}) {
  const { next, app, challenge } = await searchParams;
  // Reach app mode: a fresh sign-in that never touches this browser's session. Skip the "already
  // signed in" branch entirely (no read, no refresh write-back, no redirect to next).
  const appMode = readAppMode(
    new URLSearchParams({ app: app ?? "", challenge: challenge ?? "" }),
  );
  if (appMode) return <LoginClient appMode={appMode} />;
  // app=reach with a bad or missing challenge: back to the app, never a web sign-in inside the
  // app's browser tab.
  if (app === "reach") redirect(reachCallbackUrl({ error: "bad_request" }));

  const cookieStore = await cookies();
  const sealed = cookieStore.get(SESSION_COOKIE)?.value;

  const session = await getSession(sealed);
  if (session) {
    // If getSession refreshed the token, write the resealed cookie back
    if (session.resealed) {
      writeSession(cookieStore, session.resealed);
    }
    redirect(safeNext(next ?? null));
  }

  return <LoginClient />;
}
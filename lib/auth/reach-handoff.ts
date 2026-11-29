// Pure helpers for the Reach app sign-in. No server-only imports: the login page and routes share them.

export const REACH_CALLBACK = "reach://auth-callback";

export type ReachResult =
  | { ticket: string }
  | { error: "bad_request" | "handoff_failed" | "google_failed" };

/** A PKCE S256 challenge: base64url(sha256(verifier)) is exactly 43 chars. Same rule as MCloud. */
export function isValidChallenge(c: unknown): c is string {
  return typeof c === "string" && /^[A-Za-z0-9_-]{43}$/.test(c);
}

export function reachCallbackUrl(r: ReachResult): string {
  return "ticket" in r
    ? `${REACH_CALLBACK}?ticket=${encodeURIComponent(r.ticket)}`
    : `${REACH_CALLBACK}?error=${r.error}`;
}

export function readAppMode(params: URLSearchParams): { app: "reach"; challenge: string } | null {
  const challenge = params.get("challenge");
  if (params.get("app") !== "reach" || !isValidChallenge(challenge)) return null;
  return { app: "reach", challenge };
}

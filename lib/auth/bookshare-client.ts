import "server-only";

/**
 * Bookshare sign-in handoff, the same rail as MCloud's: post the signed-in person's WorkOS token
 * pair to Bookshare, which seals it into a one-time ticket and answers with the address that
 * redeems it. Bookshare has its own secret (BOOKSHARE_PARTNER_SECRET), not MCloud's.
 * Logs the target and the failure reason only: never the secret or tokens.
 */
export async function requestBookshareHandoff(
  tokens: { accessToken: string; refreshToken: string },
  redirectTo: string,
): Promise<{ ok: boolean; url?: string; error?: string }> {
  const base = process.env.BOOKSHARE_BASE?.replace(/\/$/, "");
  const secret = process.env.BOOKSHARE_PARTNER_SECRET;
  if (!base || !secret) {
    console.error("[handoff] Bookshare is not configured", { base: Boolean(base), secret: Boolean(secret) });
    return { ok: false, error: "Bookshare sign-in isn't set up." };
  }
  const target = `${base}/api/partner/auth/handoff`;
  try {
    // redirect: "error": a 30x would drop the x-partner-secret header.
    const res = await fetch(target, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-partner-secret": secret },
      body: JSON.stringify({ ...tokens, redirectTo }),
      redirect: "error",
    });
    const d = await res.json().catch(() => null);
    const url = typeof d?.url === "string" ? d.url : "";
    // Only ever send the browser to Bookshare itself, whatever the response says.
    if (!res.ok || !url || new URL(url).origin !== new URL(base).origin) {
      console.error(`[handoff] Bookshare refused: POST ${target} -> ${res.status}`, { error: d?.error ?? null, hasUrl: Boolean(url) });
      return { ok: false, error: d?.error ?? "Could not start the handoff. Please try again." };
    }
    return { ok: true, url };
  } catch (err) {
    console.error(`[handoff] request failed: POST ${target}`, err);
    return { ok: false, error: "Network error. Please try again." };
  }
}

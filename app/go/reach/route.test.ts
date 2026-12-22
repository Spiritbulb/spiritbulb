import { describe, it, expect } from "vitest";
import { GET } from "@/app/go/reach/route";
import { NextRequest } from "next/server";

const C = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
function req(url: string, cookie?: string) {
  return new NextRequest(new URL(url), cookie ? { headers: { cookie } } : undefined);
}

describe("/go/reach", () => {
  it("sends the bare link to the Reach web sign-in, with Reach's link preview", async () => {
    const res = await GET(req("https://spiritb.uk/go/reach"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("set-cookie")).toBeNull();
    const html = await res.text();
    expect(html).toContain('<meta http-equiv="refresh" content="0;url=https://app.mcloud.co.ke/login">');
    expect(html).toContain('location.replace("https://app.mcloud.co.ke/login")');
    expect(html).toContain('<meta property="og:title" content="Sign in to Reach">');
    expect(html).toContain('<meta property="og:image" content="https://spiritb.uk/go/reach/og">');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(html).not.toContain("reach://");
  });

  it("still sends an empty challenge back to the app", async () => {
    const res = await GET(req("https://spiritb.uk/go/reach?challenge="));
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("reach://auth-callback?error=bad_request");
  });

  it("rejects a malformed challenge", async () => {
    const res = await GET(req("https://spiritb.uk/go/reach?challenge=bad"));
    expect(res.headers.get("location")).toBe("reach://auth-callback?error=bad_request");
  });

  it("sends a valid challenge to a fresh app-mode login", async () => {
    const res = await GET(req(`https://spiritb.uk/go/reach?challenge=${C}`));
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(`https://spiritb.uk/login?app=reach&challenge=${C}`);
  });

  it("ignores an existing sb_session and never touches it", async () => {
    const res = await GET(req(`https://spiritb.uk/go/reach?challenge=${C}`, "sb_session=sealed"));
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(`https://spiritb.uk/login?app=reach&challenge=${C}`);
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});

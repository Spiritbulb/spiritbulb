import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";

vi.mock("@/lib/auth/mcloud-client", () => ({
  verifyCode: vi.fn(async () => ({ ok: true, accessToken: "at_abc", refreshToken: "rt_abc", expiresIn: 3600 })),
  requestReachTicket: vi.fn(async () => ({ ok: true, ticket: "t1" })),
}));

import { POST } from "@/app/api/auth/verify-code/route";
import { verifyCode, requestReachTicket } from "@/lib/auth/mcloud-client";
import { openSession } from "@/lib/auth/session-crypto";

beforeEach(() => { process.env.SESSION_ENC_KEY = Buffer.alloc(32, 7).toString("base64"); });
afterEach(() => vi.restoreAllMocks());

function req(body: unknown) {
  return new Request("http://localhost/api/auth/verify-code", { method: "POST", body: JSON.stringify(body) });
}

describe("verify-code route", () => {
  it("sets an ENCRYPTED session cookie holding the full token set", async () => {
    const res = await POST(req({ email: "a@b.com", code: "000000" }) as never);
    expect(res.status).toBe(200);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("sb_session=");
    expect(setCookie).not.toContain("at_abc"); // opaque, not the raw token
    expect(setCookie.toLowerCase()).toContain("httponly");
    // Extract the cookie value and confirm it decrypts to the full set.
    const value = decodeURIComponent(setCookie.split("sb_session=")[1].split(";")[0]);
    const data = await openSession(value);
    expect(data).toMatchObject({ accessToken: "at_abc", refreshToken: "rt_abc" });
    expect(data!.expiresAt).toBeGreaterThan(Date.now());
  });

  it("401s a bad code without setting a cookie", async () => {
    (verifyCode as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ ok: false, error: "bad" });
    const res = await POST(req({ email: "a@b.com", code: "999999" }) as never);
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("400s missing code", async () => {
    const res = await POST(req({ email: "a@b.com" }) as never);
    expect(res.status).toBe(400);
  });

  describe("app mode (Reach)", () => {
    const challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
    const appBody = { email: "a@b.com", code: "000000", app: "reach", challenge };

    it("hands a ticket to the app and writes no cookie", async () => {
      const res = await POST(req(appBody) as never);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ redirect: "reach://auth-callback?ticket=t1" });
      expect(res.headers.get("set-cookie")).toBeNull();
      expect(requestReachTicket).toHaveBeenCalledWith(
        { accessToken: "at_abc", refreshToken: "rt_abc" },
        challenge,
      );
    });

    it("reports handoff_failed when MCloud refuses", async () => {
      (requestReachTicket as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ ok: false, error: "x" });
      const res = await POST(req(appBody) as never);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ redirect: "reach://auth-callback?error=handoff_failed" });
      expect(res.headers.get("set-cookie")).toBeNull();
    });

    it("400s a bad challenge without verifying the code", async () => {
      (verifyCode as ReturnType<typeof vi.fn>).mockClear();
      const res = await POST(req({ ...appBody, challenge: "bad" }) as never);
      expect(res.status).toBe(400);
      expect(verifyCode).not.toHaveBeenCalled();
      expect(res.headers.get("set-cookie")).toBeNull();
    });

    it("401s a bad code without a cookie", async () => {
      (verifyCode as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ ok: false, error: "bad" });
      const res = await POST(req(appBody) as never);
      expect(res.status).toBe(401);
      expect(res.headers.get("set-cookie")).toBeNull();
    });
  });
});

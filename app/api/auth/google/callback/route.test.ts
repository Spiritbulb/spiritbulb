import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { authenticateWithCode, jar, store } = vi.hoisted(() => {
  const store: { saved: Record<string, string> } = { saved: {} };
  return {
    store,
    authenticateWithCode: vi.fn(),
    jar: {
      get: vi.fn((name: string) => (name in store.saved ? { value: store.saved[name] } : undefined)),
      set: vi.fn(),
      delete: vi.fn(),
    },
  };
});
vi.mock("@workos-inc/node", () => ({
  WorkOS: class {
    userManagement = { authenticateWithCode };
  },
}));

vi.mock("@/lib/auth/mcloud-client", () => ({
  requestReachTicket: vi.fn(async () => ({ ok: true, ticket: "t1" })),
}));

vi.mock("next/headers", () => ({ cookies: async () => jar }));

import { GET } from "@/app/api/auth/google/callback/route";
import { requestReachTicket } from "@/lib/auth/mcloud-client";

const C = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
// A JWT-shaped access token so the web path can read `exp`.
const AT = `h.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 300 })).toString("base64url")}.s`;

beforeEach(() => {
  vi.clearAllMocks();
  process.env.SESSION_ENC_KEY = Buffer.alloc(32, 7).toString("base64");
  store.saved = { g_oauth_state: "st", g_oauth_next: "/home" };
  authenticateWithCode.mockResolvedValue({ accessToken: AT, refreshToken: "rt" });
});

function callback(qs = "?code=c1&state=st") {
  return GET(new NextRequest(`https://spiritb.uk/api/auth/google/callback${qs}`));
}

function expectAllCleared() {
  for (const name of ["g_oauth_state", "g_oauth_next", "g_oauth_app"]) {
    expect(jar.delete).toHaveBeenCalledWith(name);
  }
}

describe("google callback, Reach app mode", () => {
  it("a state mismatch goes back to the app as google_failed", async () => {
    store.saved.g_oauth_app = `reach:${C}`;
    const res = await callback("?code=c1&state=other");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("reach://auth-callback?error=google_failed");
    expect(authenticateWithCode).not.toHaveBeenCalled();
    expectAllCleared();
  });

  it("a good exchange hands a ticket to the app and writes no session cookie", async () => {
    store.saved.g_oauth_app = `reach:${C}`;
    const res = await callback();
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("reach://auth-callback?ticket=t1");
    expect(res.headers.get("set-cookie") ?? "").not.toContain("sb_session");
    expect(requestReachTicket).toHaveBeenCalledWith({ accessToken: AT, refreshToken: "rt" }, C);
    expectAllCleared();
  });

  it("a mangled g_oauth_app is still app mode and fails as bad_request", async () => {
    store.saved.g_oauth_app = "garbage";
    const res = await callback();
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("reach://auth-callback?error=bad_request");
    expect(res.headers.get("set-cookie") ?? "").not.toContain("sb_session");
    expect(requestReachTicket).not.toHaveBeenCalled();
    expectAllCleared();
  });

  it("a failed ticket request goes back to the app as handoff_failed", async () => {
    store.saved.g_oauth_app = `reach:${C}`;
    (requestReachTicket as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ ok: false });
    const res = await callback();
    expect(res.headers.get("location")).toBe("reach://auth-callback?error=handoff_failed");
    expectAllCleared();
  });
});

describe("google callback, web mode", () => {
  it("writes sb_session and redirects to next", async () => {
    const res = await callback();
    expect(res.headers.get("location")).toBe("https://spiritb.uk/home");
    expect(res.headers.get("set-cookie") ?? "").toContain("sb_session=");
    expect(requestReachTicket).not.toHaveBeenCalled();
    expectAllCleared();
  });
});

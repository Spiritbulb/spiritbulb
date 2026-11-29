import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { getAuthorizationUrl, jar } = vi.hoisted(() => ({
  getAuthorizationUrl: vi.fn<(opts: Record<string, unknown>) => string>(() => "https://api.workos.test/authorize"),
  jar: { set: vi.fn(), delete: vi.fn(), get: vi.fn() },
}));
vi.mock("@workos-inc/node", () => ({
  WorkOS: class {
    userManagement = { getAuthorizationUrl };
  },
}));

vi.mock("next/headers", () => ({ cookies: async () => jar }));

import { GET } from "@/app/api/auth/google/start/route";

const C = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

beforeEach(() => vi.clearAllMocks());

function start(qs: string) {
  return GET(new NextRequest(`https://spiritb.uk/api/auth/google/start${qs}`));
}

describe("google start", () => {
  it("app mode stores g_oauth_app and asks Google for an account choice", async () => {
    const res = await start(`?app=reach&challenge=${C}`);
    expect(res.status).toBe(307);
    expect(jar.set).toHaveBeenCalledWith("g_oauth_app", `reach:${C}`, expect.any(Object));
    expect(jar.delete).not.toHaveBeenCalledWith("g_oauth_app");
    const opts = getAuthorizationUrl.mock.calls[0][0];
    expect(opts.providerQueryParams).toEqual({ prompt: "select_account" });
    expect(opts.provider).toBe("GoogleOAuth");
  });

  it("web mode clears g_oauth_app and sends no prompt", async () => {
    const res = await start(`?next=/home`);
    expect(res.status).toBe(307);
    expect(jar.delete).toHaveBeenCalledWith("g_oauth_app");
    expect(jar.set).not.toHaveBeenCalledWith("g_oauth_app", expect.anything(), expect.anything());
    const opts = getAuthorizationUrl.mock.calls[0][0];
    expect(opts.providerQueryParams).toBeUndefined();
  });

  it("app=reach with a bad challenge goes back to the app without starting Google", async () => {
    const res = await start(`?app=reach&challenge=bad`);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("reach://auth-callback?error=bad_request");
    expect(getAuthorizationUrl).not.toHaveBeenCalled();
  });
});

import { describe, it, expect, vi, afterEach } from "vitest";

vi.mock("@/lib/auth/session", () => ({
  SESSION_COOKIE: "sb_session",
  getSession: vi.fn(),
}));
vi.mock("@/lib/auth/bookshare-client", () => ({ requestBookshareHandoff: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: () => ({ value: "sealed" }) })),
}));

import { GET } from "@/app/go/bookshare/route";
import { getSession } from "@/lib/auth/session";
import { requestBookshareHandoff } from "@/lib/auth/bookshare-client";
import { NextRequest } from "next/server";

const req = (url: string) => new NextRequest(new URL(url));
const signedIn = () =>
  (getSession as ReturnType<typeof vi.fn>).mockResolvedValue({
    data: { accessToken: "at", refreshToken: "rt", expiresAt: Date.now() + 1e5 },
  });
afterEach(() => vi.restoreAllMocks());

describe("/go/bookshare", () => {
  it("sends a signed-in person to Bookshare's ticket address, passing `to` through", async () => {
    signedIn();
    (requestBookshareHandoff as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      url: "https://bookshare.example/auth/handoff?ticket=abc",
    });
    const res = await GET(req("https://spiritb.uk/go/bookshare?to=/u/x"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://bookshare.example/auth/handoff?ticket=abc");
    expect(requestBookshareHandoff).toHaveBeenCalledWith({ accessToken: "at", refreshToken: "rt" }, "/u/x");
  });

  it("sends a signed-out person to sign in first, coming back through this route", async () => {
    (getSession as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    const res = await GET(req("https://spiritb.uk/go/bookshare?to=/me"));
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("next")).toBe("/go/bookshare?to=%2Fme");
  });

  it("stops on the Bookshare error page when the handoff fails, rather than looping through /login", async () => {
    signedIn();
    (requestBookshareHandoff as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: false, error: "no" });
    const res = await GET(req("https://spiritb.uk/go/bookshare"));
    expect(res.headers.get("location")).toBe("https://spiritb.uk/handoff-failed?app=bookshare");
  });
});

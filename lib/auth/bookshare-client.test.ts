import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { requestBookshareHandoff } from "@/lib/auth/bookshare-client";

const realFetch = global.fetch;
const tokens = { accessToken: "at", refreshToken: "rt" };
const ok = (url: string) => new Response(JSON.stringify({ url }), { status: 200 });

beforeEach(() => {
  process.env.BOOKSHARE_BASE = "https://bookshare.example/";
  process.env.BOOKSHARE_PARTNER_SECRET = "book-secret";
});
afterEach(() => {
  global.fetch = realFetch;
  vi.restoreAllMocks();
});

describe("requestBookshareHandoff", () => {
  it("posts the tokens and return path to Bookshare with its own secret", async () => {
    const spy = vi.fn<(url: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(async () =>
      ok("https://bookshare.example/auth/handoff?ticket=abc")
    );
    global.fetch = spy as unknown as typeof fetch;
    const res = await requestBookshareHandoff(tokens, "/u/x");
    expect(res).toEqual({ ok: true, url: "https://bookshare.example/auth/handoff?ticket=abc" });
    const [url, init] = spy.mock.calls[0];
    expect(String(url)).toBe("https://bookshare.example/api/partner/auth/handoff");
    expect(init?.method).toBe("POST");
    expect(init?.redirect).toBe("error");
    expect((init?.headers as Record<string, string>)["x-partner-secret"]).toBe("book-secret");
    expect(JSON.parse(String(init?.body))).toEqual({ accessToken: "at", refreshToken: "rt", redirectTo: "/u/x" });
  });

  it("refuses a returned address that isn't on Bookshare (no open redirect)", async () => {
    global.fetch = vi.fn(async () => ok("https://evil.example/auth/handoff?ticket=abc")) as unknown as typeof fetch;
    const res = await requestBookshareHandoff(tokens, "/me");
    expect(res.ok).toBe(false);
  });

  it("returns not-ok on a non-2xx", async () => {
    global.fetch = vi.fn(async () =>
      new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 })
    ) as unknown as typeof fetch;
    expect((await requestBookshareHandoff(tokens, "/me")).ok).toBe(false);
  });

  it("never calls Bookshare without the secret or the address", async () => {
    const spy = vi.fn();
    global.fetch = spy as unknown as typeof fetch;
    delete process.env.BOOKSHARE_PARTNER_SECRET;
    expect((await requestBookshareHandoff(tokens, "/me")).ok).toBe(false);
    process.env.BOOKSHARE_PARTNER_SECRET = "book-secret";
    delete process.env.BOOKSHARE_BASE;
    expect((await requestBookshareHandoff(tokens, "/me")).ok).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  it("returns not-ok on a network error", async () => {
    global.fetch = vi.fn(async () => {
      throw new Error("down");
    }) as unknown as typeof fetch;
    expect((await requestBookshareHandoff(tokens, "/me")).ok).toBe(false);
  });
});

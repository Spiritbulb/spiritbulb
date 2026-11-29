import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { requestCode, verifyCode, requestHandoff, requestReachTicket, mcloudEnvFrom } from "@/lib/auth/mcloud-client";

const realFetch = global.fetch;

beforeEach(() => {
  process.env.MCLOUD_BASE = "https://mcloud.co.ke/api/partner";
  process.env.PARTNER_AUTH_SECRET = "test-secret";
});
afterEach(() => {
  global.fetch = realFetch;
  vi.restoreAllMocks();
});

describe("requestCode", () => {
  it("returns ok on 200", async () => {
    global.fetch = vi.fn(async () =>
      new Response(JSON.stringify({ ok: true }), { status: 200 })
    ) as unknown as typeof fetch;
    const res = await requestCode("a@b.com");
    expect(res.ok).toBe(true);
  });

  it("calls the send-code endpoint", async () => {
    const spy = vi.fn(async () =>
      new Response(JSON.stringify({ ok: true }), { status: 200 })
    );
    global.fetch = spy as unknown as typeof fetch;
    await requestCode("a@b.com");
    expect(spy).toHaveBeenCalledWith(
      "https://mcloud.co.ke/api/partner/auth/send-code",
      expect.anything()
    );
  });

  it("sends the x-partner-secret header (partner routes are secret-gated)", async () => {
    const spy = vi.fn(
      async (_url: string, _init?: RequestInit) =>
        new Response(JSON.stringify({ ok: true }), { status: 200 })
    );
    global.fetch = spy as unknown as typeof fetch;
    await requestCode("a@b.com");
    const init = spy.mock.calls[0][1];
    const sent = init?.headers as Record<string, string> | undefined;
    expect(sent?.["x-partner-secret"]).toBe("test-secret");
  });

  it("fails when PARTNER_AUTH_SECRET is unset (no silent unauthenticated call)", async () => {
    delete process.env.PARTNER_AUTH_SECRET;
    const spy = vi.fn();
    global.fetch = spy as unknown as typeof fetch;
    const res = await requestCode("a@b.com");
    expect(res.ok).toBe(false);
    // must not have called MCloud at all without the secret
    expect(spy).not.toHaveBeenCalled();
  });

  it("returns an error on non-200", async () => {
    global.fetch = vi.fn(async () =>
      new Response(JSON.stringify({ error: "rate limited" }), { status: 429 })
    ) as unknown as typeof fetch;
    const res = await requestCode("a@b.com");
    expect(res.ok).toBe(false);
    expect(res.error).toBeTruthy();
  });
});

describe("verifyCode", () => {
  it("returns tokens on success (200 + accessToken)", async () => {
    global.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({ accessToken: "at_123", refreshToken: "rt_456", expiresIn: 3600 }),
        { status: 200 }
      )
    ) as unknown as typeof fetch;
    const res = await verifyCode("a@b.com", "000000");
    expect(res.ok).toBe(true);
    expect(res.accessToken).toBe("at_123");
    expect(res.refreshToken).toBe("rt_456");
    expect(res.expiresIn).toBe(3600);
  });

  it("calls the verify endpoint", async () => {
    const spy = vi.fn(async () =>
      new Response(JSON.stringify({ accessToken: "at_123" }), { status: 200 })
    );
    global.fetch = spy as unknown as typeof fetch;
    await verifyCode("a@b.com", "000000");
    expect(spy).toHaveBeenCalledWith(
      "https://mcloud.co.ke/api/partner/auth/verify",
      expect.anything()
    );
  });

  it("fails a bad code (400)", async () => {
    global.fetch = vi.fn(async () =>
      new Response(JSON.stringify({ error: "invalid code" }), { status: 400 })
    ) as unknown as typeof fetch;
    const res = await verifyCode("a@b.com", "999999");
    expect(res.ok).toBe(false);
    expect(res.accessToken).toBeUndefined();
  });
});

describe("requestHandoff", () => {
  it("returns the handoff url on success", async () => {
    global.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({ url: "https://mcloud.co.ke/auth/handoff?ticket=abc" }),
        { status: 200 }
      )
    ) as unknown as typeof fetch;
    const res = await requestHandoff({ accessToken: "at", refreshToken: "rt" }, "/org/onboarding");
    expect(res.ok).toBe(true);
    expect(res.url).toContain("/auth/handoff?ticket=");
  });

  it("calls the handoff endpoint with the partner secret and tokens", async () => {
    const spy = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) =>
      new Response(JSON.stringify({ url: "https://x/auth/handoff?ticket=abc" }), { status: 200 })
    );
    global.fetch = spy as unknown as typeof fetch;
    await requestHandoff({ accessToken: "at", refreshToken: "rt" }, "/x");
    const [url, init] = spy.mock.calls[0];
    expect(String(url)).toBe("https://mcloud.co.ke/api/partner/auth/handoff");
    const headers = init?.headers as Record<string, string>;
    expect(headers["x-partner-secret"]).toBe("test-secret");
    const body = String(init?.body);
    expect(body).toContain("at");
    expect(body).toContain("rt");
    expect(body).toContain("/x");
  });

  it("returns not-ok on a non-2xx", async () => {
    global.fetch = vi.fn(async () =>
      new Response(JSON.stringify({ error: "no" }), { status: 401 })
    ) as unknown as typeof fetch;
    const res = await requestHandoff({ accessToken: "at", refreshToken: "rt" }, "/x");
    expect(res.ok).toBe(false);
  });

  it("returns not-ok when the response has no url", async () => {
    global.fetch = vi.fn(async () =>
      new Response(JSON.stringify({}), { status: 200 })
    ) as unknown as typeof fetch;
    const res = await requestHandoff({ accessToken: "at", refreshToken: "rt" }, "/x");
    expect(res.ok).toBe(false);
  });
});

describe("requestHandoff on staging", () => {
  beforeEach(() => {
    process.env.MCLOUD_STAGING_BASE = "https://staging.mcloud.co.ke/api/partner";
  });
  afterEach(() => {
    delete process.env.MCLOUD_STAGING_BASE;
  });

  it("asks staging, not production, for the ticket", async () => {
    const spy = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ url: "https://staging.mcloud.co.ke/auth/handoff?ticket=t" }), { status: 200 })
    );
    global.fetch = spy as unknown as typeof fetch;
    const res = await requestHandoff({ accessToken: "at", refreshToken: "rt" }, "/org", "staging");
    expect(res.ok).toBe(true);
    expect(String(spy.mock.calls[0][0])).toBe("https://staging.mcloud.co.ke/api/partner/auth/handoff");
  });

  it("fails without calling anything when MCLOUD_STAGING_BASE is unset (never falls back to production)", async () => {
    delete process.env.MCLOUD_STAGING_BASE;
    const spy = vi.fn();
    global.fetch = spy as unknown as typeof fetch;
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await requestHandoff({ accessToken: "at", refreshToken: "rt" }, "/org", "staging");
    expect(res.ok).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("mcloudEnvFrom", () => {
  it("is staging only for the exact value", () => {
    expect(mcloudEnvFrom("staging")).toBe("staging");
    for (const v of [null, "", "production", "Staging", "staging ", "https://evil.example"]) {
      expect(mcloudEnvFrom(v)).toBe("production");
    }
  });
});

describe("requestReachTicket", () => {
  const tokens = { accessToken: "at", refreshToken: "rt" };
  const challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

  it("returns the ticket and sends client + challenge", async () => {
    const spy = vi.fn(
      async (_url: string, _init?: RequestInit) =>
        new Response(JSON.stringify({ ticket: "t1" }), { status: 200 })
    );
    global.fetch = spy as unknown as typeof fetch;
    const res = await requestReachTicket(tokens, challenge);
    expect(res).toEqual({ ok: true, ticket: "t1" });
    expect(spy.mock.calls[0][0]).toBe("https://mcloud.co.ke/api/partner/auth/handoff");
    const init = spy.mock.calls[0][1]!;
    expect(JSON.parse(init.body as string)).toEqual({ ...tokens, client: "reach", codeChallenge: challenge });
    expect((init.headers as Record<string, string>)["x-partner-secret"]).toBe("test-secret");
    expect(init.redirect).toBe("error");
  });

  it("fails on a 400", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    global.fetch = vi.fn(async () =>
      new Response(JSON.stringify({ error: "Invalid code challenge" }), { status: 400 })
    ) as unknown as typeof fetch;
    expect((await requestReachTicket(tokens, challenge)).ok).toBe(false);
  });

  it("fails on a 200 without a ticket", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    global.fetch = vi.fn(async () =>
      new Response(JSON.stringify({ url: "https://x" }), { status: 200 })
    ) as unknown as typeof fetch;
    expect((await requestReachTicket(tokens, challenge)).ok).toBe(false);
  });

  it("never logs tokens or the challenge", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    global.fetch = vi.fn(async () =>
      new Response(JSON.stringify({ error: "nope" }), { status: 400 })
    ) as unknown as typeof fetch;
    await requestReachTicket({ accessToken: "AT-secret-1", refreshToken: "RT-secret-2" }, challenge);
    const logged = JSON.stringify(err.mock.calls);
    expect(logged).not.toContain(challenge);
    expect(logged).not.toContain("AT-secret-1");
    expect(logged).not.toContain("RT-secret-2");
    expect(logged).not.toContain("test-secret");
  });
});

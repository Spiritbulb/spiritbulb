import { describe, it, expect, vi, beforeEach } from "vitest";

const cookiesMock = vi.fn(async () => ({ get: () => ({ value: "sealed" }) }));
const redirectMock = vi.fn((to: string) => {
  throw new Error(`NEXT_REDIRECT:${to}`);
});
vi.mock("next/headers", () => ({ cookies: () => cookiesMock() }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => redirectMock(to) }));
vi.mock("@/lib/auth/session", () => ({
  SESSION_COOKIE: "sb_session",
  getSession: vi.fn(),
  writeSession: vi.fn(),
}));
vi.mock("./login-client", () => ({ default: () => null }));

import LoginPage from "@/app/(auth)/login/page";
import LoginClient from "@/app/(auth)/login/login-client";
import { getSession, writeSession } from "@/lib/auth/session";

const C = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
const signedIn = { data: { accessToken: "at", refreshToken: "rt", expiresAt: Date.now() + 1e5 } };

beforeEach(() => {
  vi.clearAllMocks();
  (getSession as ReturnType<typeof vi.fn>).mockResolvedValue(signedIn);
});

describe("login page", () => {
  it("app mode renders the form and never short-circuits or reads the session", async () => {
    const el = (await LoginPage({
      searchParams: Promise.resolve({ app: "reach", challenge: C, next: "/home" }),
    })) as { type: unknown; props: { appMode: unknown } };
    expect(el.type).toBe(LoginClient);
    expect(el.props.appMode).toEqual({ app: "reach", challenge: C });
    expect(redirectMock).not.toHaveBeenCalled();
    expect(getSession).not.toHaveBeenCalled();
    expect(cookiesMock).not.toHaveBeenCalled();
    expect(writeSession).not.toHaveBeenCalled();
  });

  it("without app mode, a signed-in visitor is redirected to next", async () => {
    await expect(
      LoginPage({ searchParams: Promise.resolve({ next: "/home" }) }),
    ).rejects.toThrow("NEXT_REDIRECT:/home");
    expect(redirectMock).toHaveBeenCalledWith("/home");
    expect(getSession).toHaveBeenCalled();
  });

  it("app=reach with a bad challenge goes back to the app, never into a web sign-in", async () => {
    await expect(
      LoginPage({ searchParams: Promise.resolve({ app: "reach", challenge: "bad", next: "/home" }) }),
    ).rejects.toThrow("NEXT_REDIRECT:reach://auth-callback?error=bad_request");
    expect(getSession).not.toHaveBeenCalled();
    expect(cookiesMock).not.toHaveBeenCalled();
  });

  it("app=reach with no challenge goes back to the app as well", async () => {
    await expect(
      LoginPage({ searchParams: Promise.resolve({ app: "reach" }) }),
    ).rejects.toThrow("NEXT_REDIRECT:reach://auth-callback?error=bad_request");
  });
});

import { describe, it, expect } from "vitest";
import { isValidChallenge, reachCallbackUrl, readAppMode, REACH_CALLBACK } from "@/lib/auth/reach-handoff";

const C = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

describe("reachCallbackUrl", () => {
  it("carries a ticket", () => {
    expect(reachCallbackUrl({ ticket: "abc" })).toBe("reach://auth-callback?ticket=abc");
  });
  it("carries an error code", () => {
    expect(reachCallbackUrl({ error: "handoff_failed" })).toBe("reach://auth-callback?error=handoff_failed");
  });
  it("encodes the ticket", () => {
    expect(reachCallbackUrl({ ticket: "a&b" })).toBe("reach://auth-callback?ticket=a%26b");
  });
  it("exposes the callback base", () => {
    expect(REACH_CALLBACK).toBe("reach://auth-callback");
  });
});

describe("isValidChallenge", () => {
  it("accepts 43 base64url chars", () => expect(isValidChallenge(C)).toBe(true));
  it("rejects wrong length, bad chars and non-strings", () => {
    expect(isValidChallenge(C + "a")).toBe(false);
    expect(isValidChallenge(C.slice(1))).toBe(false);
    expect(isValidChallenge(C.slice(1) + "+")).toBe(false);
    expect(isValidChallenge(undefined)).toBe(false);
    expect(isValidChallenge(null)).toBe(false);
    expect(isValidChallenge(42)).toBe(false);
  });
});

describe("readAppMode", () => {
  it("reads app=reach with a valid challenge", () => {
    expect(readAppMode(new URLSearchParams(`app=reach&challenge=${C}`))).toEqual({ app: "reach", challenge: C });
  });
  it("rejects a bad challenge", () => {
    expect(readAppMode(new URLSearchParams("app=reach&challenge=bad"))).toBeNull();
  });
  it("requires app=reach", () => {
    expect(readAppMode(new URLSearchParams(`challenge=${C}`))).toBeNull();
    expect(readAppMode(new URLSearchParams(`app=other&challenge=${C}`))).toBeNull();
  });
});

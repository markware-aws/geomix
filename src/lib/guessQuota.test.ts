import { describe, it, expect } from "vitest";
import { canStartGame, formatQuotaRemaining } from "@/lib/guessQuota";
import type { GameQuota } from "@/lib/guessApi";

describe("guessQuota", () => {
  const quota: GameQuota = {
    used: 2,
    limit: 3,
    remaining: 1,
    resetsAt: "2026-05-01T00:00:00.000Z",
  };

  it("canStartGame returns true when remaining > 0", () => {
    expect(canStartGame(quota)).toBe(true);
    expect(canStartGame({ ...quota, remaining: 0 })).toBe(false);
  });

  it("formatQuotaRemaining includes counts in Greek", () => {
    const text = formatQuotaRemaining(quota, "el");
    expect(text).toContain("1");
    expect(text).toContain("3");
  });

  it("formatQuotaRemaining includes counts in English", () => {
    const text = formatQuotaRemaining(quota, "en");
    expect(text).toContain("1 of 3");
  });
});

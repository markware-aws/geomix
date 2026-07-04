import { describe, it, expect, vi, beforeEach } from "vitest";
import { QuotaService } from "../services/QuotaService";
import { ForbiddenError } from "../domain/errors";
import type { IGameRepository } from "../repositories/interfaces";

describe("QuotaService", () => {
  const mockRepo: IGameRepository = {
    create: vi.fn(),
    findById: vi.fn(),
    countStartedSince: vi.fn(),
    updateAfterGuess: vi.fn(),
    completeGame: vi.fn(),
    findLeaderboard: vi.fn(),
    linkGuestGamesToUser: vi.fn(),
  };

  let service: QuotaService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new QuotaService(mockRepo);
  });

  it("returns remaining games for the month", async () => {
    vi.mocked(mockRepo.countStartedSince).mockResolvedValue(1);

    const quota = await service.getMonthlyQuota("user-1");

    expect(quota.used).toBe(1);
    expect(quota.limit).toBe(3);
    expect(quota.remaining).toBe(2);
    expect(quota.resetsAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("allows start when under limit", async () => {
    vi.mocked(mockRepo.countStartedSince).mockResolvedValue(2);

    const quota = await service.assertCanStart("user-1");
    expect(quota.remaining).toBe(1);
  });

  it("throws when monthly limit reached", async () => {
    vi.mocked(mockRepo.countStartedSince).mockResolvedValue(3);

    await expect(service.assertCanStart("user-1")).rejects.toThrow(ForbiddenError);
  });
});

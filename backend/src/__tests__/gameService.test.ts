import { describe, it, expect, vi, beforeEach } from "vitest";
import { GameService } from "../services/GameService";
import { ForbiddenError } from "../domain/errors";
import type {
  IGameRepository,
  ILocationRepository,
  GameWithRounds,
} from "../repositories/interfaces";
import type { AuthService } from "../services/AuthService";
import type { QuotaService } from "../services/QuotaService";
import { ScoringService } from "../services/ScoringService";

describe("GameService", () => {
  const mockGameRepo: IGameRepository = {
    create: vi.fn(),
    findById: vi.fn(),
    countStartedSince: vi.fn(),
    updateAfterGuess: vi.fn(),
    completeGame: vi.fn(),
    findLeaderboard: vi.fn(),
    linkGuestGamesToUser: vi.fn(),
  };

  const mockLocationRepo: ILocationRepository = {
    countActive: vi.fn(),
    pickRandom: vi.fn(),
    findById: vi.fn(),
    upsert: vi.fn(),
    distanceMeters: vi.fn(),
  };

  const mockAuth: Pick<AuthService, "resolveUserId"> = {
    resolveUserId: vi.fn(),
  };

  const mockQuota: Pick<QuotaService, "assertCanStart" | "getMonthlyQuota"> = {
    assertCanStart: vi.fn(),
    getMonthlyQuota: vi.fn(),
  };

  let service: GameService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new GameService(
      mockGameRepo,
      mockLocationRepo,
      new ScoringService(),
      mockAuth as AuthService,
      mockQuota as QuotaService,
    );
  });

  it("rejects start without auth user", async () => {
    await expect(
      service.startGame({
        roundCount: 5,
        displayName: "Player",
        authUser: undefined as unknown as { supabaseId: string },
      }),
    ).rejects.toThrow(ForbiddenError);
  });

  it("starts game and returns updated quota", async () => {
    vi.mocked(mockAuth.resolveUserId).mockResolvedValue("user-db-1");
    vi.mocked(mockQuota.assertCanStart).mockResolvedValue({
      used: 0,
      limit: 3,
      remaining: 3,
      resetsAt: "2026-05-01T00:00:00.000Z",
    });
    vi.mocked(mockLocationRepo.countActive).mockResolvedValue(22);
    vi.mocked(mockLocationRepo.pickRandom).mockResolvedValue([
      { id: "loc-1" } as never,
      { id: "loc-2" } as never,
      { id: "loc-3" } as never,
      { id: "loc-4" } as never,
      { id: "loc-5" } as never,
    ]);
    vi.mocked(mockGameRepo.create).mockResolvedValue({
      id: "game-1",
      roundCount: 5,
      status: "IN_PROGRESS",
      totalScore: 0,
      totalDistanceMeters: 0,
      displayName: "Player",
      userId: "user-db-1",
      guestSessionId: null,
      startedAt: new Date(),
      completedAt: null,
      rounds: [],
    } as GameWithRounds);

    const result = await service.startGame({
      roundCount: 5,
      displayName: "Player",
      authUser: { supabaseId: "sb-1", email: "a@test.com" },
    });

    expect(result.game.id).toBe("game-1");
    expect(result.quota.used).toBe(1);
    expect(result.quota.remaining).toBe(2);
    expect(mockGameRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "user-db-1" }),
    );
  });
});

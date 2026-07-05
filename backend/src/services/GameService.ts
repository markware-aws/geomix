import type {
  IGameRepository,
  ILocationRepository,
  GameWithRounds,
} from "../repositories/interfaces";
import type {
  AuthUser,
  GameSummary,
  GameQuota,
  GuessResult,
  RoundCount,
  StreetViewRound,
} from "../domain/types";
import { ROUND_COUNTS } from "../domain/types";
import { BadRequestError, ForbiddenError, NotFoundError } from "../domain/errors";
import { ScoringService } from "./ScoringService";
import { AuthService } from "./AuthService";
import { QuotaService } from "./QuotaService";

export class GameService {
  constructor(
    private gameRepo: IGameRepository,
    private locationRepo: ILocationRepository,
    private scoring: ScoringService,
    private auth: AuthService,
    private quota: QuotaService,
  ) {}

  async getQuota(authUser: AuthUser): Promise<GameQuota> {
    const userId = await this.auth.resolveUserId(
      authUser.supabaseId,
      authUser.email?.split("@")[0] ?? "Player",
    );
    return this.quota.getMonthlyQuota(userId);
  }

  async startGame(input: {
    roundCount: RoundCount;
    displayName: string;
    authUser: AuthUser;
  }) {
    if (!input.authUser) {
      throw new ForbiddenError("Sign in required to play Greece GeoGuessr");
    }

    if (!ROUND_COUNTS.includes(input.roundCount)) {
      throw new BadRequestError("roundCount must be 5, 10, or 20");
    }

    const displayName = input.displayName.trim().slice(0, 32);
    if (displayName.length < 2) {
      throw new BadRequestError("displayName must be at least 2 characters");
    }

    const userId = await this.auth.resolveUserId(input.authUser.supabaseId, displayName);
    const quota = await this.quota.assertCanStart(userId);

    const activeCount = await this.locationRepo.countActive();
    if (activeCount < input.roundCount) {
      throw new BadRequestError(
        `Not enough locations (${activeCount} active, need ${input.roundCount})`,
      );
    }

    const locations = await this.locationRepo.pickRandom(input.roundCount);
    const game = await this.gameRepo.create({
      roundCount: input.roundCount,
      displayName,
      userId,
      locationIds: locations.map((l) => l.id),
    });

    return {
      game: this.toSummary(game),
      quota: {
        ...quota,
        used: quota.used + 1,
        remaining: Math.max(0, quota.remaining - 1),
      },
    };
  }

  async getGame(gameId: string, authUser: AuthUser): Promise<GameSummary> {
    const game = await this.requireGame(gameId);
    await this.assertGameOwnerBySupabaseId(game, authUser);
    return this.toSummary(game);
  }

  async getRoundStreetView(
    gameId: string,
    roundNumber: number,
    authUser: AuthUser,
  ): Promise<StreetViewRound> {
    const game = await this.requireGame(gameId);
    await this.assertGameOwnerBySupabaseId(game, authUser);

    const round = game.rounds.find((r) => r.roundNumber === roundNumber);
    if (!round) throw new NotFoundError("Round not found");
    if (round.answeredAt) {
      throw new BadRequestError("Round already answered");
    }

    const loc = round.location;
    return {
      roundNumber,
      latitude: loc.latitude,
      longitude: loc.longitude,
      heading: loc.heading,
      pitch: loc.pitch,
      panoId: loc.panoId,
    };
  }

  async submitGuess(
    gameId: string,
    roundNumber: number,
    guessLat: number,
    guessLng: number,
    authUser: AuthUser,
  ): Promise<GuessResult> {
    const game = await this.requireGame(gameId);
    await this.assertGameOwnerBySupabaseId(game, authUser);

    if (game.status === "COMPLETED") {
      throw new BadRequestError("Game already completed");
    }

    const round = game.rounds.find((r) => r.roundNumber === roundNumber);
    if (!round) throw new NotFoundError("Round not found");
    if (round.answeredAt) {
      throw new BadRequestError("Round already answered");
    }

    const expectedRound = game.rounds.filter((r) => r.answeredAt).length + 1;
    if (roundNumber !== expectedRound) {
      throw new BadRequestError(`Expected round ${expectedRound}, got ${roundNumber}`);
    }

    const distanceMeters = await this.locationRepo.distanceMeters(
      round.locationId,
      guessLat,
      guessLng,
    );
    const score = this.scoring.scoreFromDistanceMeters(distanceMeters);

    const updated = await this.gameRepo.updateAfterGuess(gameId, roundNumber, {
      guessLat,
      guessLng,
      distanceMeters,
      score,
    });

    const answeredCount = updated.rounds.filter((r) => r.answeredAt).length;
    const isLastRound = answeredCount >= updated.roundCount;
    let gameCompleted = false;

    if (isLastRound) {
      await this.gameRepo.completeGame(gameId);
      gameCompleted = true;
    }

    return {
      roundNumber,
      distanceMeters: Math.round(distanceMeters),
      score,
      gameTotalScore: updated.totalScore,
      gameTotalDistanceMeters: updated.totalDistanceMeters,
      actualLat: round.location.latitude,
      actualLng: round.location.longitude,
      guessLat,
      guessLng,
      labelEl: round.location.labelEl,
      labelEn: round.location.labelEn,
      isLastRound,
      gameCompleted,
    };
  }

  async assertGameOwnerBySupabaseId(
    game: GameWithRounds,
    authUser: AuthUser,
  ): Promise<void> {
    if (!game.userId) {
      throw new ForbiddenError("Invalid game");
    }
    const userId = await this.auth.resolveUserId(
      authUser.supabaseId,
      authUser.email?.split("@")[0] ?? "Player",
    );
    if (game.userId !== userId) {
      throw new ForbiddenError("Not your game");
    }
  }

  private async requireGame(gameId: string): Promise<GameWithRounds> {
    const game = await this.gameRepo.findById(gameId);
    if (!game) throw new NotFoundError("Game not found");
    return game;
  }

  private toSummary(game: GameWithRounds): GameSummary {
    const answeredRounds = game.rounds.filter((r) => r.answeredAt).length;
    const currentRound = Math.min(answeredRounds + 1, game.roundCount);

    return {
      id: game.id,
      roundCount: game.roundCount,
      status: game.status,
      totalScore: game.totalScore,
      totalDistanceMeters: game.totalDistanceMeters,
      displayName: game.displayName,
      currentRound,
      answeredRounds,
      completedAt: game.completedAt?.toISOString() ?? null,
    };
  }
}

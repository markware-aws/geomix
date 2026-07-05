import { PrismaLocationRepository } from "./repositories/prisma/PrismaLocationRepository";
import { PrismaGameRepository } from "./repositories/prisma/PrismaGameRepository";
import { PrismaUserRepository } from "./repositories/prisma/PrismaUserRepository";
import { PrismaGuestSessionRepository } from "./repositories/prisma/PrismaGuestSessionRepository";
import { ScoringService } from "./services/ScoringService";
import { LeaderboardService } from "./services/LeaderboardService";
import { AuthService } from "./services/AuthService";
import { QuotaService } from "./services/QuotaService";
import { GameService } from "./services/GameService";

const locationRepo = new PrismaLocationRepository();
const gameRepo = new PrismaGameRepository();
const userRepo = new PrismaUserRepository();
const guestRepo = new PrismaGuestSessionRepository();
const scoringService = new ScoringService();
const authService = new AuthService(userRepo, guestRepo, gameRepo);
const quotaService = new QuotaService(gameRepo);
const gameService = new GameService(
  gameRepo,
  locationRepo,
  scoringService,
  authService,
  quotaService,
);
const leaderboardService = new LeaderboardService(gameRepo);

export {
  locationRepo,
  gameRepo,
  userRepo,
  guestRepo,
  scoringService,
  authService,
  quotaService,
  gameService,
  leaderboardService,
};

export type Services = {
  gameService: GameService;
  leaderboardService: LeaderboardService;
  authService: AuthService;
};

export function createServices(): Services {
  return { gameService, leaderboardService, authService };
}

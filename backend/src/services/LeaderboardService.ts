import type { IGameRepository } from "../repositories/interfaces";
import type { LeaderboardEntry } from "../domain/types";

export class LeaderboardService {
  constructor(private gameRepo: IGameRepository) {}

  async getLeaderboard(roundCount: number, limit: number): Promise<LeaderboardEntry[]> {
    const games = await this.gameRepo.findLeaderboard(roundCount, limit);
    return games.map((g, index) => ({
      rank: index + 1,
      displayName: g.displayName,
      totalScore: g.totalScore,
      totalDistanceMeters: g.totalDistanceMeters,
      roundCount: g.roundCount,
      completedAt: g.completedAt!.toISOString(),
    }));
  }
}

import type { IGameRepository } from "../repositories/interfaces";
import type { GameQuota } from "../domain/types";
import { ForbiddenError } from "../domain/errors";
import {
  MONTHLY_GAME_LIMIT,
  startOfCurrentMonthUtc,
  startOfNextMonthUtc,
} from "../domain/quota";

export class QuotaService {
  constructor(private gameRepo: IGameRepository) {}

  async getMonthlyQuota(userId: string, now = new Date()): Promise<GameQuota> {
    const since = startOfCurrentMonthUtc(now);
    const used = await this.gameRepo.countStartedSince(userId, since);
    const limit = MONTHLY_GAME_LIMIT;
    return {
      used,
      limit,
      remaining: Math.max(0, limit - used),
      resetsAt: startOfNextMonthUtc(now).toISOString(),
    };
  }

  async assertCanStart(userId: string, now = new Date()): Promise<GameQuota> {
    const quota = await this.getMonthlyQuota(userId, now);
    if (quota.used >= quota.limit) {
      throw new ForbiddenError(
        `Monthly game limit reached (${quota.limit} per month). Resets on the 1st.`,
      );
    }
    return quota;
  }
}

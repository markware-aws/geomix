import type {
  IGameRepository,
  IGuestSessionRepository,
  IUserRepository,
} from "../repositories/interfaces";
import { BadRequestError, NotFoundError } from "../domain/errors";

export class AuthService {
  constructor(
    private userRepo: IUserRepository,
    private guestRepo: IGuestSessionRepository,
    private gameRepo: IGameRepository,
  ) {}

  async resolveUserId(authSupabaseId: string, displayName: string): Promise<string> {
    const user = await this.userRepo.upsertFromSupabase(authSupabaseId, displayName);
    return user.id;
  }

  async ensureGuestSession(
    guestSessionId: string | undefined,
    displayName: string,
  ): Promise<string> {
    if (guestSessionId) {
      const existing = await this.guestRepo.findById(guestSessionId);
      if (existing) return existing.id;
    }
    const session = await this.guestRepo.create(displayName);
    return session.id;
  }

  async linkGuestToUser(guestSessionId: string, supabaseId: string, displayName: string) {
    const guest = await this.guestRepo.findById(guestSessionId);
    if (!guest) throw new NotFoundError("Guest session not found");
    if (guest.linkedUserId) {
      throw new BadRequestError("Guest session already linked");
    }

    const user = await this.userRepo.upsertFromSupabase(supabaseId, displayName);
    await this.guestRepo.linkToUser(guestSessionId, user.id);
    const linkedGames = await this.gameRepo.linkGuestGamesToUser(guestSessionId, user.id);

    return { userId: user.id, linkedGames };
  }
}

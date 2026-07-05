import type { Location, Round, Game, User, GuestSession } from "@prisma/client";

export type GameWithRounds = Game & { rounds: (Round & { location: Location })[] };

export interface ILocationRepository {
  countActive(): Promise<number>;
  pickRandom(count: number, excludeIds?: string[]): Promise<Location[]>;
  findById(id: string): Promise<Location | null>;
  upsert(data: {
    slug: string;
    latitude: number;
    longitude: number;
    heading?: number;
    pitch?: number;
    panoId?: string;
    labelEl?: string;
    labelEn?: string;
  }): Promise<Location>;
  distanceMeters(
    locationId: string,
    guessLat: number,
    guessLng: number,
  ): Promise<number>;
}

export interface IGameRepository {
  create(data: {
    roundCount: number;
    displayName: string;
    userId: string;
    locationIds: string[];
  }): Promise<GameWithRounds>;
  findById(id: string): Promise<GameWithRounds | null>;
  countStartedSince(userId: string, since: Date): Promise<number>;
  updateAfterGuess(
    gameId: string,
    roundNumber: number,
    data: {
      guessLat: number;
      guessLng: number;
      distanceMeters: number;
      score: number;
    },
  ): Promise<GameWithRounds>;
  completeGame(gameId: string): Promise<Game>;
  findLeaderboard(roundCount: number, limit: number): Promise<Game[]>;
  linkGuestGamesToUser(guestSessionId: string, userId: string): Promise<number>;
}

export interface IUserRepository {
  findBySupabaseId(supabaseId: string): Promise<User | null>;
  upsertFromSupabase(supabaseId: string, displayName: string): Promise<User>;
}

export interface IGuestSessionRepository {
  findById(id: string): Promise<GuestSession | null>;
  create(displayName: string): Promise<GuestSession>;
  linkToUser(guestSessionId: string, userId: string): Promise<GuestSession>;
}

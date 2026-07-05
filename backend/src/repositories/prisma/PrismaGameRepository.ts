import { GameStatus } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import type { GameWithRounds, IGameRepository } from "../interfaces";

export class PrismaGameRepository implements IGameRepository {
  async create(data: {
    roundCount: number;
    displayName: string;
    userId: string;
    locationIds: string[];
  }): Promise<GameWithRounds> {
    return prisma.game.create({
      data: {
        roundCount: data.roundCount,
        displayName: data.displayName,
        userId: data.userId,
        rounds: {
          create: data.locationIds.map((locationId, index) => ({
            locationId,
            roundNumber: index + 1,
          })),
        },
      },
      include: {
        rounds: {
          include: { location: true },
          orderBy: { roundNumber: "asc" },
        },
      },
    });
  }

  async findById(id: string): Promise<GameWithRounds | null> {
    return prisma.game.findUnique({
      where: { id },
      include: {
        rounds: {
          include: { location: true },
          orderBy: { roundNumber: "asc" },
        },
      },
    });
  }

  async countStartedSince(userId: string, since: Date): Promise<number> {
    return prisma.game.count({
      where: {
        userId,
        startedAt: { gte: since },
      },
    });
  }

  async updateAfterGuess(
    gameId: string,
    roundNumber: number,
    data: {
      guessLat: number;
      guessLng: number;
      distanceMeters: number;
      score: number;
    },
  ): Promise<GameWithRounds> {
    const round = await prisma.round.findFirst({
      where: { gameId, roundNumber },
    });
    if (!round) throw new Error("Round not found");

    await prisma.round.update({
      where: { id: round.id },
      data: {
        guessLat: data.guessLat,
        guessLng: data.guessLng,
        distanceMeters: data.distanceMeters,
        score: data.score,
        answeredAt: new Date(),
      },
    });

    await prisma.game.update({
      where: { id: gameId },
      data: {
        totalScore: { increment: data.score },
        totalDistanceMeters: { increment: data.distanceMeters },
      },
    });

    const updated = await this.findById(gameId);
    if (!updated) throw new Error("Game not found after update");
    return updated;
  }

  async completeGame(gameId: string) {
    return prisma.game.update({
      where: { id: gameId },
      data: {
        status: GameStatus.COMPLETED,
        completedAt: new Date(),
      },
    });
  }

  async findLeaderboard(roundCount: number, limit: number) {
    return prisma.game.findMany({
      where: {
        status: GameStatus.COMPLETED,
        roundCount,
      },
      orderBy: [
        { totalScore: "desc" },
        { totalDistanceMeters: "asc" },
        { completedAt: "asc" },
      ],
      take: limit,
    });
  }

  async linkGuestGamesToUser(guestSessionId: string, userId: string): Promise<number> {
    const result = await prisma.game.updateMany({
      where: { guestSessionId, userId: null },
      data: { userId },
    });
    return result.count;
  }
}

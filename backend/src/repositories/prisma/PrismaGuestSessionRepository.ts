import { prisma } from "../../lib/prisma";
import type { IGuestSessionRepository } from "../interfaces";

export class PrismaGuestSessionRepository implements IGuestSessionRepository {
  findById(id: string) {
    return prisma.guestSession.findUnique({ where: { id } });
  }

  create(displayName: string) {
    return prisma.guestSession.create({ data: { displayName } });
  }

  linkToUser(guestSessionId: string, userId: string) {
    return prisma.guestSession.update({
      where: { id: guestSessionId },
      data: { linkedUserId: userId },
    });
  }
}

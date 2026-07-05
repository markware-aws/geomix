import { prisma } from "../../lib/prisma";
import type { IUserRepository } from "../interfaces";

export class PrismaUserRepository implements IUserRepository {
  findBySupabaseId(supabaseId: string) {
    return prisma.user.findUnique({ where: { supabaseId } });
  }

  upsertFromSupabase(supabaseId: string, displayName: string) {
    return prisma.user.upsert({
      where: { supabaseId },
      create: { supabaseId, displayName },
      update: { displayName },
    });
  }
}

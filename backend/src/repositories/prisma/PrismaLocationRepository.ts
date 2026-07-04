import type { Location } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import type { ILocationRepository } from "../interfaces";

export class PrismaLocationRepository implements ILocationRepository {
  async countActive(): Promise<number> {
    return prisma.location.count({ where: { active: true } });
  }

  async pickRandom(count: number, excludeIds: string[] = []): Promise<Location[]> {
    const locations = await prisma.location.findMany({
      where: {
        active: true,
        ...(excludeIds.length ? { id: { notIn: excludeIds } } : {}),
      },
    });

    const shuffled = [...locations].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
  }

  async findById(id: string): Promise<Location | null> {
    return prisma.location.findUnique({ where: { id } });
  }

  async upsert(data: {
    slug: string;
    latitude: number;
    longitude: number;
    heading?: number;
    pitch?: number;
    panoId?: string;
    labelEl?: string;
    labelEn?: string;
  }): Promise<Location> {
    return prisma.location.upsert({
      where: { slug: data.slug },
      create: {
        slug: data.slug,
        latitude: data.latitude,
        longitude: data.longitude,
        heading: data.heading ?? 0,
        pitch: data.pitch ?? 0,
        panoId: data.panoId,
        labelEl: data.labelEl,
        labelEn: data.labelEn,
      },
      update: {
        latitude: data.latitude,
        longitude: data.longitude,
        heading: data.heading ?? 0,
        pitch: data.pitch ?? 0,
        panoId: data.panoId,
        labelEl: data.labelEl,
        labelEn: data.labelEn,
        active: true,
      },
    });
  }

  async distanceMeters(
    locationId: string,
    guessLat: number,
    guessLng: number,
  ): Promise<number> {
    const result = await prisma.$queryRaw<{ distance_meters: number }[]>`
      SELECT ST_Distance(
        ST_SetSRID(ST_MakePoint(${guessLng}, ${guessLat}), 4326)::geography,
        ST_SetSRID(ST_MakePoint(l.longitude, l.latitude), 4326)::geography
      ) AS distance_meters
      FROM locations l
      WHERE l.id = ${locationId}
    `;
    return result[0]?.distance_meters ?? 0;
  }
}

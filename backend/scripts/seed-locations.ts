import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

interface SeedLocation {
  slug: string;
  latitude: number;
  longitude: number;
  heading?: number;
  pitch?: number;
  panoId?: string;
  labelEl?: string;
  labelEn?: string;
}

async function main() {
  const file = path.join(__dirname, "locations.seed.json");
  const raw = fs.readFileSync(file, "utf8");
  const locations: SeedLocation[] = JSON.parse(raw);

  for (const loc of locations) {
    await prisma.location.upsert({
      where: { slug: loc.slug },
      create: {
        slug: loc.slug,
        latitude: loc.latitude,
        longitude: loc.longitude,
        heading: loc.heading ?? 0,
        pitch: loc.pitch ?? 0,
        panoId: loc.panoId,
        labelEl: loc.labelEl,
        labelEn: loc.labelEn,
      },
      update: {
        latitude: loc.latitude,
        longitude: loc.longitude,
        heading: loc.heading ?? 0,
        pitch: loc.pitch ?? 0,
        panoId: loc.panoId,
        labelEl: loc.labelEl,
        labelEn: loc.labelEn,
        active: true,
      },
    });
    console.log(`Upserted ${loc.slug}`);
  }

  console.log(`Done — ${locations.length} locations seeded.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

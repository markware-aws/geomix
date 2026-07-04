-- Drop S3 photo column; add Street View fields
ALTER TABLE "locations" DROP CONSTRAINT IF EXISTS "locations_s3_key_key";
ALTER TABLE "locations" DROP COLUMN IF EXISTS "s3_key";
ALTER TABLE "locations" ADD COLUMN IF NOT EXISTS "slug" TEXT;
ALTER TABLE "locations" ADD COLUMN IF NOT EXISTS "heading" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "locations" ADD COLUMN IF NOT EXISTS "pitch" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "locations" ADD COLUMN IF NOT EXISTS "pano_id" TEXT;

UPDATE "locations" SET "slug" = id WHERE "slug" IS NULL;
ALTER TABLE "locations" ALTER COLUMN "slug" SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "locations_slug_key" ON "locations"("slug");

CREATE INDEX IF NOT EXISTS "games_user_id_started_at_idx" ON "games"("user_id", "started_at");

-- Members' places need an admin's approval; soft delete; highlights; photos in Vercel Blob.
-- Existing rows keep showing as they did ("published"). Clearing the seeded places is a separate,
-- backed-up step (scripts/clear-places.ts), not part of this migration.
ALTER TABLE "places" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'published';
ALTER TABLE "places" ADD COLUMN "reject_reason" TEXT;
ALTER TABLE "places" ADD COLUMN "highlights" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "places" ADD COLUMN "added_by_name" TEXT;
ALTER TABLE "places" ADD COLUMN "reviewed_at" TIMESTAMP(3);
ALTER TABLE "places" ADD COLUMN "reviewed_by_id" TEXT;
ALTER TABLE "places" ADD COLUMN "deleted_at" TIMESTAMP(3);
ALTER TABLE "places" ADD CONSTRAINT "places_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "places_section_status_deleted_at_created_at_idx" ON "places"("section", "status", "deleted_at", "created_at");

ALTER TABLE "place_photos" ALTER COLUMN "data" DROP NOT NULL;
ALTER TABLE "place_photos" ADD COLUMN "blob_path" TEXT;
ALTER TABLE "place_photos" ADD COLUMN "width" INTEGER;
ALTER TABLE "place_photos" ADD COLUMN "height" INTEGER;
ALTER TABLE "place_photos" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;

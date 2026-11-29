-- Places move from Google Places to OpenStreetMap: the ID column is renamed, Google-only
-- columns are dropped, and the OpenStreetMap details that may now be stored are added.
-- Rows from the Google version (if any) can't be mapped to OpenStreetMap IDs, so they are cleared.
DELETE FROM "places";

ALTER TABLE "places" RENAME COLUMN "google_place_id" TO "osm_id";
ALTER INDEX "places_google_place_id_idx" RENAME TO "places_osm_id_idx";
ALTER INDEX "places_google_place_id_section_city_key" RENAME TO "places_osm_id_section_city_key";

ALTER TABLE "places" DROP COLUMN "cached_rating",
DROP COLUMN "cached_review_count",
ALTER COLUMN "name" SET NOT NULL,
ADD COLUMN "type_label" TEXT,
ADD COLUMN "address" TEXT,
ADD COLUMN "phone" TEXT,
ADD COLUMN "website" TEXT,
ADD COLUMN "opening_hours" TEXT;

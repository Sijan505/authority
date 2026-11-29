-- CreateEnum
CREATE TYPE "PlaceSection" AS ENUM ('GAAS', 'BAAS', 'KAPAS');

-- CreateTable
CREATE TABLE "places" (
    "id" TEXT NOT NULL,
    "google_place_id" TEXT NOT NULL,
    "section" "PlaceSection" NOT NULL,
    "city" TEXT NOT NULL,
    "name" TEXT,
    "category" TEXT,
    "cached_rating" DOUBLE PRECISION,
    "cached_review_count" INTEGER,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "cached_at" TIMESTAMP(3),
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "featured_rank" INTEGER,
    "authority_note" TEXT,
    "is_hidden" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "places_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "places_section_city_idx" ON "places"("section", "city");

-- CreateIndex
CREATE INDEX "places_google_place_id_idx" ON "places"("google_place_id");

-- CreateIndex
CREATE INDEX "places_cached_at_idx" ON "places"("cached_at");

-- CreateIndex
CREATE UNIQUE INDEX "places_google_place_id_section_city_key" ON "places"("google_place_id", "section", "city");


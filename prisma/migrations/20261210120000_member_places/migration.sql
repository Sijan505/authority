-- AlterTable
ALTER TABLE "places" ADD COLUMN "added_by_id" TEXT,
ADD COLUMN "description" TEXT;

-- CreateTable
CREATE TABLE "place_photos" (
    "id" TEXT NOT NULL,
    "place_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "place_photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "places_added_by_id_idx" ON "places"("added_by_id");

-- CreateIndex
CREATE INDEX "place_photos_place_id_idx" ON "place_photos"("place_id");

-- CreateIndex
CREATE INDEX "place_photos_user_id_idx" ON "place_photos"("user_id");

-- AddForeignKey
ALTER TABLE "places" ADD CONSTRAINT "places_added_by_id_fkey" FOREIGN KEY ("added_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "place_photos" ADD CONSTRAINT "place_photos_place_id_fkey" FOREIGN KEY ("place_id") REFERENCES "places"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "place_photos" ADD CONSTRAINT "place_photos_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

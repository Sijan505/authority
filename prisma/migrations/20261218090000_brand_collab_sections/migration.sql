-- AlterTable
ALTER TABLE "brand_collabs" ADD COLUMN     "facts" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "offer" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "offer_note" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "section" TEXT NOT NULL DEFAULT 'gaas',
ADD COLUMN     "subtitle" TEXT NOT NULL DEFAULT '';


-- Collabs posted before sections existed: fashion work goes under Kapas, the rest under Gaas.
UPDATE "brand_collabs" SET "section" = 'kapas' WHERE "category" IN ('styling', 'modelling');

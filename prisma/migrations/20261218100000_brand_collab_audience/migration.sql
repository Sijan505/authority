-- AlterTable
ALTER TABLE "brand_collabs" ADD COLUMN     "audience" TEXT NOT NULL DEFAULT 'listed';

-- CreateTable
CREATE TABLE "brand_collab_viewers" (
    "collab_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "brand_collab_viewers_pkey" PRIMARY KEY ("collab_id","user_id")
);

-- CreateIndex
CREATE INDEX "brand_collab_viewers_user_id_idx" ON "brand_collab_viewers"("user_id");

-- AddForeignKey
ALTER TABLE "brand_collab_viewers" ADD CONSTRAINT "brand_collab_viewers_collab_id_fkey" FOREIGN KEY ("collab_id") REFERENCES "brand_collabs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brand_collab_viewers" ADD CONSTRAINT "brand_collab_viewers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Collabs already posted stay shown to admins only until an admin chooses "All members".
UPDATE "brand_collabs" SET "audience" = 'listed';

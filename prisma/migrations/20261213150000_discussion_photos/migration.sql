-- CreateTable
CREATE TABLE "discussion_photos" (
    "id" TEXT NOT NULL,
    "post_id" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "data_small" BYTEA NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,

    CONSTRAINT "discussion_photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "discussion_photos_post_id_key" ON "discussion_photos"("post_id");

-- AddForeignKey
ALTER TABLE "discussion_photos" ADD CONSTRAINT "discussion_photos_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "discussion_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

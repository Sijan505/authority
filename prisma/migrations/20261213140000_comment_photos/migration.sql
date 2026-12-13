-- CreateTable
CREATE TABLE "comment_photos" (
    "id" TEXT NOT NULL,
    "comment_id" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "data_small" BYTEA NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,

    CONSTRAINT "comment_photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "comment_photos_comment_id_key" ON "comment_photos"("comment_id");

-- AddForeignKey
ALTER TABLE "comment_photos" ADD CONSTRAINT "comment_photos_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

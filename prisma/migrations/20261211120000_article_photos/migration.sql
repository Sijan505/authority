-- CreateTable
CREATE TABLE "article_photos" (
    "id" TEXT NOT NULL,
    "article_id" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "data_small" BYTEA NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "caption" TEXT NOT NULL DEFAULT '',
    "alt" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "is_cover" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "article_photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "article_photos_article_id_sort_order_idx" ON "article_photos"("article_id", "sort_order");

-- AddForeignKey
ALTER TABLE "article_photos" ADD CONSTRAINT "article_photos_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "articles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

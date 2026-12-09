-- AlterTable
ALTER TABLE "articles" ADD COLUMN "author_id" TEXT;

-- CreateIndex
CREATE INDEX "articles_author_id_idx" ON "articles"("author_id");

-- AddForeignKey
ALTER TABLE "articles" ADD CONSTRAINT "articles_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "brand_collabs" (
    "id" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT '',
    "deadline" TIMESTAMP(3),
    "photo_path" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "brand_collabs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "brand_collab_interests" (
    "id" TEXT NOT NULL,
    "collab_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "brand_collab_interests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_broadcasts" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "link" TEXT NOT NULL,
    "audience" TEXT NOT NULL,
    "field_id" TEXT,
    "target_id" TEXT,
    "recipients" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'sending',
    "sent_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_broadcasts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "brand_collabs_status_created_at_idx" ON "brand_collabs"("status", "created_at");

-- CreateIndex
CREATE INDEX "brand_collab_interests_user_id_idx" ON "brand_collab_interests"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "brand_collab_interests_collab_id_user_id_key" ON "brand_collab_interests"("collab_id", "user_id");

-- CreateIndex
CREATE INDEX "admin_broadcasts_created_at_idx" ON "admin_broadcasts"("created_at");

-- AddForeignKey
ALTER TABLE "brand_collabs" ADD CONSTRAINT "brand_collabs_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brand_collab_interests" ADD CONSTRAINT "brand_collab_interests_collab_id_fkey" FOREIGN KEY ("collab_id") REFERENCES "brand_collabs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brand_collab_interests" ADD CONSTRAINT "brand_collab_interests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_broadcasts" ADD CONSTRAINT "admin_broadcasts_sent_by_id_fkey" FOREIGN KEY ("sent_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_broadcasts" ADD CONSTRAINT "admin_broadcasts_target_id_fkey" FOREIGN KEY ("target_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- The Exchange: "Open to collab" posts, their photos, interest requests and reports.

CREATE TABLE "exchange_posts" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "field_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reject_reason" TEXT NOT NULL DEFAULT '',
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "approved_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "renewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "exchange_posts_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "exchange_posts_status_field_id_created_at_idx" ON "exchange_posts"("status", "field_id", "created_at");
CREATE INDEX "exchange_posts_user_id_idx" ON "exchange_posts"("user_id");
ALTER TABLE "exchange_posts" ADD CONSTRAINT "exchange_posts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exchange_posts" ADD CONSTRAINT "exchange_posts_field_id_fkey" FOREIGN KEY ("field_id") REFERENCES "fields"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "exchange_posts" ADD CONSTRAINT "exchange_posts_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "exchange_photos" (
    "id" TEXT NOT NULL,
    "post_id" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "data_small" BYTEA NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    CONSTRAINT "exchange_photos_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "exchange_photos_post_id_key" ON "exchange_photos"("post_id");
ALTER TABLE "exchange_photos" ADD CONSTRAINT "exchange_photos_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "exchange_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "exchange_interests" (
    "id" TEXT NOT NULL,
    "post_id" TEXT NOT NULL,
    "sender_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "sender_shares" BOOLEAN NOT NULL DEFAULT false,
    "poster_shares" BOOLEAN NOT NULL DEFAULT false,
    "responded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "exchange_interests_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "exchange_interests_post_id_sender_id_key" ON "exchange_interests"("post_id", "sender_id");
CREATE INDEX "exchange_interests_sender_id_created_at_idx" ON "exchange_interests"("sender_id", "created_at");
ALTER TABLE "exchange_interests" ADD CONSTRAINT "exchange_interests_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "exchange_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exchange_interests" ADD CONSTRAINT "exchange_interests_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "exchange_reports" (
    "id" TEXT NOT NULL,
    "reporter_id" TEXT NOT NULL,
    "post_id" TEXT,
    "interest_id" TEXT,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "resolved_by_id" TEXT,
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "exchange_reports_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "exchange_reports_status_created_at_idx" ON "exchange_reports"("status", "created_at");
ALTER TABLE "exchange_reports" ADD CONSTRAINT "exchange_reports_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exchange_reports" ADD CONSTRAINT "exchange_reports_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "exchange_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "exchange_reports" ADD CONSTRAINT "exchange_reports_interest_id_fkey" FOREIGN KEY ("interest_id") REFERENCES "exchange_interests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- "A new member joined" push notifications (lib/join-notice.ts).

-- Account → "Notify me when new members join". On by default; only members and admins ever get it.
ALTER TABLE "users" ADD COLUMN "notify_new_members" BOOLEAN NOT NULL DEFAULT true;

-- One notification sent about new members (or an admin's test): the admin log.
CREATE TABLE "join_notice_batches" (
    "id" TEXT NOT NULL,
    "test" BOOLEAN NOT NULL DEFAULT false,
    "test_by_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'sending',
    "member_count" INTEGER NOT NULL DEFAULT 0,
    "recipients" INTEGER NOT NULL DEFAULT 0,
    "devices" INTEGER NOT NULL DEFAULT 0,
    "failures" INTEGER NOT NULL DEFAULT 0,
    "failure_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sent_at" TIMESTAMP(3),
    CONSTRAINT "join_notice_batches_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "join_notice_batches_test_created_at_idx" ON "join_notice_batches"("test", "created_at");
ALTER TABLE "join_notice_batches" ADD CONSTRAINT "join_notice_batches_test_by_id_fkey" FOREIGN KEY ("test_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- A person becoming a member: one row per person ever, so nobody is announced twice.
CREATE TABLE "member_join_events" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "joined_at" TIMESTAMP(3) NOT NULL,
    "batch_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "member_join_events_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "member_join_events_user_id_key" ON "member_join_events"("user_id");
CREATE INDEX "member_join_events_batch_id_joined_at_idx" ON "member_join_events"("batch_id", "joined_at");
ALTER TABLE "member_join_events" ADD CONSTRAINT "member_join_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "member_join_events" ADD CONSTRAINT "member_join_events_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "join_notice_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Members who are already members were announced long ago (or never need to be): record them as
-- done, in a closed batch, so re-activating one of them later never sends "a new member joined".
INSERT INTO "join_notice_batches" ("id", "status", "failure_note", "sent_at")
VALUES ('existing-members', 'sent', 'Members before notifications began: not announced.', CURRENT_TIMESTAMP);
INSERT INTO "member_join_events" ("id", "user_id", "joined_at", "batch_id")
SELECT 'existing-' || "id", "id", COALESCE("joined_at", "created_at"), 'existing-members'
FROM "users"
WHERE "joined_at" IS NOT NULL;

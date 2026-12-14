-- When each member's current membership began. Members only see messages and notifications
-- created at or after this moment. Set by the server when a membership is activated (a new
-- member, or one coming back after their membership lapsed); renewals leave it alone.
-- Stored in UTC like every other timestamp; NULL for admins, who see everything.
ALTER TABLE "users" ADD COLUMN "joined_at" TIMESTAMP(3);
-- True where joined_at could not be worked out and the account's creation date was used.
ALTER TABLE "users" ADD COLUMN "joined_at_estimated" BOOLEAN NOT NULL DEFAULT false;

-- Existing members: the start of their latest unbroken run of activated memberships.
WITH subs AS (
  SELECT
    "user_id",
    "starts_at",
    MAX("expires_at") OVER (
      PARTITION BY "user_id" ORDER BY "starts_at", "id"
      ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
    ) AS "prev_end"
  FROM "subscriptions"
  WHERE "package" = 'PRO' AND "status" = 'ACTIVE' AND "starts_at" IS NOT NULL AND "starts_at" <= NOW()
),
joined AS (
  SELECT "user_id", MAX("starts_at") AS "joined_at"
  FROM subs
  WHERE "prev_end" IS NULL OR "starts_at" > "prev_end"
  GROUP BY "user_id"
)
UPDATE "users" u
SET "joined_at" = joined."joined_at"
FROM joined
WHERE u."id" = joined."user_id" AND u."role" = 'MEMBER';

-- Members with no activation on record: fall back to when the account was created.
UPDATE "users"
SET "joined_at" = "created_at", "joined_at_estimated" = true
WHERE "role" = 'MEMBER' AND "joined_at" IS NULL;

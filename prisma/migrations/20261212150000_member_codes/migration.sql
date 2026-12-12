-- App sign-in is now a username and a code given out by an admin; email sign-up is gone.

-- AlterTable: the username, and the code's hash in place of the email password's
ALTER TABLE "users" ADD COLUMN "username" TEXT;
ALTER TABLE "users" RENAME COLUMN "password_hash" TO "access_code_hash";
-- Passwords chosen at email sign-up are not codes an admin gave out: they stop working.
UPDATE "users" SET "access_code_hash" = NULL;
ALTER TABLE "users" DROP COLUMN "email_verified_at";

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- DropTable: one-time email links are no longer used
DROP TABLE "auth_tokens";

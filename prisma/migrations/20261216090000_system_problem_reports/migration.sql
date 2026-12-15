-- Problem reports raised by the site itself (the database storage alert) have no member.
ALTER TABLE "problem_reports" ALTER COLUMN "user_id" DROP NOT NULL;

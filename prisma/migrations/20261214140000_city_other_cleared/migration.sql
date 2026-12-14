-- "Other" is no longer a city choice: every city in Nepal is listed (config/site.ts).
-- Members who chose it are asked to pick their city again (Account → City).
UPDATE "users" SET "city" = NULL WHERE "city" = 'Other';

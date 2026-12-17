-- DropIndex
DROP INDEX "Thread_content_trgm_idx";

-- DropIndex
DROP INDEX "User_fullname_trgm_idx";

-- DropIndex
DROP INDEX "User_username_trgm_idx";


-- Backfill existing video URLs
UPDATE "ThreadImage" SET "mediaType" = 'VIDEO' WHERE "image" ~* '(/video/upload/|\\.(mp4|webm|mov|m4v|ogg)(\\?.*)?$)';

-- Trigram FTS / GIN indexes for search performance
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS "Thread_content_trgm_idx" ON "Thread" USING gin ("content" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "User_username_trgm_idx" ON "User" USING gin ("username" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "User_fullname_trgm_idx" ON "User" USING gin ("fullname" gin_trgm_ops);

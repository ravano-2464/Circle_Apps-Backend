-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('IMAGE', 'VIDEO');

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "clientMessageId" TEXT;

-- AlterTable
ALTER TABLE "ThreadImage" ADD COLUMN     "mediaType" "MediaType" NOT NULL DEFAULT 'IMAGE';

-- CreateIndex
CREATE UNIQUE INDEX "Message_senderId_clientMessageId_key" ON "Message"("senderId", "clientMessageId");

-- CreateIndex
CREATE INDEX "ThreadImage_mediaType_idx" ON "ThreadImage"("mediaType");


-- Backfill existing video URLs to MediaType VIDEO
UPDATE "ThreadImage" SET "mediaType" = 'VIDEO' WHERE "image" ~* '(\\.mp4|\\.webm|\\.mov|\\.m4v|\\.ogg|/video/upload/)';
-- Enable pg_trgm and GIN indexes for fast case-insensitive search
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS "Thread_content_trgm_idx" ON "Thread" USING GIN ("content" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "User_username_trgm_idx" ON "User" USING GIN ("username" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "User_fullname_trgm_idx" ON "User" USING GIN ("fullname" gin_trgm_ops);

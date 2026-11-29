-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'REPOST';

-- AlterTable
ALTER TABLE "Thread" ADD COLUMN     "repostOfId" INTEGER;

-- AddForeignKey
ALTER TABLE "Thread" ADD CONSTRAINT "Thread_repostOfId_fkey" FOREIGN KEY ("repostOfId") REFERENCES "Thread"("id") ON DELETE CASCADE ON UPDATE CASCADE;


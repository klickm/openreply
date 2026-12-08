-- AlterTable
ALTER TABLE "Automation" ADD COLUMN     "storyId" TEXT,
ADD COLUMN     "storyPermalink" TEXT,
ADD COLUMN     "storyThumbUrl" TEXT,
ADD COLUMN     "storyTimestamp" TIMESTAMP(3),
ADD COLUMN     "storyTriggerEnabled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "DmLog" ADD COLUMN     "storyId" TEXT;

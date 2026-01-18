-- AlterTable: Add missing fields to Episode
ALTER TABLE "Episode" ADD COLUMN "videoResolution" TEXT;
ALTER TABLE "Episode" ADD COLUMN "soraGenerationStyle" TEXT;
ALTER TABLE "Episode" ADD COLUMN "editingBuffer" REAL DEFAULT 1.0;
ALTER TABLE "Episode" ADD COLUMN "effectiveDuration" INTEGER;

-- AlterTable: Add missing fields to Series
ALTER TABLE "Series" ADD COLUMN "videoResolution" TEXT;
ALTER TABLE "Series" ADD COLUMN "soraGenerationStyle" TEXT;

-- AlterTable: Add missing fields to Panel
ALTER TABLE "Panel" ADD COLUMN "rawGenerationDuration" REAL;
ALTER TABLE "Panel" ADD COLUMN "editingBuffer" REAL;

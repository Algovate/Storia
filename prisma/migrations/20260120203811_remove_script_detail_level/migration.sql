-- Remove scriptDetailLevel column from Story table
-- This field was never used in AI generation logic and is safe to remove

ALTER TABLE "Story" DROP COLUMN "scriptDetailLevel";

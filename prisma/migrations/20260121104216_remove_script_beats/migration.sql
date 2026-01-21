-- Remove scriptBeats column from Story table
-- The beats system has been deprecated and removed from the codebase.
-- All code now sets scriptBeats to null, so this column is no longer needed.

ALTER TABLE "Story" DROP COLUMN "scriptBeats";

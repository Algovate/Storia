-- Rename scriptText to storySummary to better reflect its purpose as a story summary/outline
-- rather than a full script

-- Step 1: Add new column
ALTER TABLE "Story" ADD COLUMN "storySummary" TEXT;

-- Step 2: Copy data from old column to new column
UPDATE "Story" SET "storySummary" = "scriptText" WHERE "scriptText" IS NOT NULL;

-- Step 3: Drop old column
ALTER TABLE "Story" DROP COLUMN "scriptText";

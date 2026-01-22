-- Migration: Remove Scene.setting column
-- Location information is now stored in EpisodeLocation.setting
-- This migration first migrates existing Scene.setting values to EpisodeLocation.setting,
-- then removes the Scene.setting column

-- Step 1: Update existing EpisodeLocation.setting from Scene.setting
-- For scenes that already have an episodeLocationId, copy setting to EpisodeLocation
UPDATE "EpisodeLocation"
SET "setting" = (
    SELECT "Scene"."setting"
    FROM "Scene"
    WHERE "Scene"."episodeLocationId" = "EpisodeLocation"."id"
        AND "Scene"."setting" IS NOT NULL
        AND "Scene"."setting" != ''
        AND ("EpisodeLocation"."setting" IS NULL OR "EpisodeLocation"."setting" = '')
    LIMIT 1
)
WHERE EXISTS (
    SELECT 1
    FROM "Scene"
    WHERE "Scene"."episodeLocationId" = "EpisodeLocation"."id"
        AND "Scene"."setting" IS NOT NULL
        AND "Scene"."setting" != ''
        AND ("EpisodeLocation"."setting" IS NULL OR "EpisodeLocation"."setting" = '')
);

-- Step 2: Create new EpisodeLocation records for scenes without episodeLocationId
-- For scenes that don't have an episodeLocationId but have a setting,
-- create a new EpisodeLocation and group by episode and setting to avoid duplicates
INSERT INTO "EpisodeLocation" ("id", "episodeId", "name", "description", "setting", "mood", "createdAt", "updatedAt", "isConfirmed")
SELECT 
    lower(hex(randomblob(16))) as "id",
    "Episode"."id" as "episodeId",
    COALESCE("Scene"."setting", 'Unknown Location') as "name",
    'Location created from scene setting' as "description",
    "Scene"."setting" as "setting",
    NULL as "mood",
    datetime('now') as "createdAt",
    datetime('now') as "updatedAt",
    false as "isConfirmed"
FROM "Scene"
JOIN "Story" ON "Scene"."storyId" = "Story"."id"
JOIN "Episode" ON "Story"."episodeId" = "Episode"."id"
WHERE "Scene"."episodeLocationId" IS NULL
    AND "Scene"."setting" IS NOT NULL
    AND "Scene"."setting" != ''
    AND NOT EXISTS (
        SELECT 1
        FROM "EpisodeLocation"
        WHERE "EpisodeLocation"."episodeId" = "Episode"."id"
            AND "EpisodeLocation"."setting" = "Scene"."setting"
    )
GROUP BY "Episode"."id", "Scene"."setting";

-- Step 3: Link scenes to the newly created EpisodeLocations
-- Update scenes that don't have episodeLocationId to link to matching EpisodeLocation
UPDATE "Scene"
SET "episodeLocationId" = (
    SELECT "EpisodeLocation"."id"
    FROM "EpisodeLocation"
    JOIN "Story" ON "Scene"."storyId" = "Story"."id"
    JOIN "Episode" ON "Story"."episodeId" = "Episode"."id"
    WHERE "EpisodeLocation"."episodeId" = "Episode"."id"
        AND "EpisodeLocation"."setting" = "Scene"."setting"
    LIMIT 1
)
WHERE "Scene"."episodeLocationId" IS NULL
    AND "Scene"."setting" IS NOT NULL
    AND "Scene"."setting" != '';

-- Step 4: Remove the Scene.setting column
-- Note: SQLite doesn't support DROP COLUMN directly, so we need to recreate the table
-- This is a simplified version - in production, you may need a more complex migration

-- Create new Scene table without setting column
CREATE TABLE "Scene_new" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "storyId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT,
    "description" TEXT NOT NULL,
    "mood" TEXT,
    "evidenceRefs" TEXT,
    "evidenceNote" TEXT,
    "sceneReason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "lastSyncedAt" DATETIME,
    "lastSyncDirection" TEXT,
    "episodeLocationId" TEXT,
    "seriesItemId" TEXT,
    CONSTRAINT "Scene_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Scene_episodeLocationId_fkey" FOREIGN KEY ("episodeLocationId") REFERENCES "EpisodeLocation" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Scene_seriesItemId_fkey" FOREIGN KEY ("seriesItemId") REFERENCES "SeriesItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- Copy data from old table to new table (excluding setting column)
INSERT INTO "Scene_new" (
    "id", "storyId", "order", "name", "description", "mood",
    "evidenceRefs", "evidenceNote", "sceneReason",
    "createdAt", "updatedAt", "lastSyncedAt", "lastSyncDirection",
    "episodeLocationId", "seriesItemId"
)
SELECT 
    "id", "storyId", "order", "name", "description", "mood",
    "evidenceRefs", "evidenceNote", "sceneReason",
    "createdAt", "updatedAt", "lastSyncedAt", "lastSyncDirection",
    "episodeLocationId", "seriesItemId"
FROM "Scene";

-- Drop old table
DROP TABLE "Scene";

-- Rename new table to Scene
ALTER TABLE "Scene_new" RENAME TO "Scene";

-- Recreate indexes
CREATE INDEX "Scene_storyId_order_idx" ON "Scene"("storyId", "order");
CREATE INDEX "Scene_episodeLocationId_idx" ON "Scene"("episodeLocationId");
CREATE INDEX "Scene_seriesItemId_idx" ON "Scene"("seriesItemId");

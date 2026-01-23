-- CreateTable
CREATE TABLE "SystemSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'system',
    "audioEnabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" DATETIME NOT NULL,
    "updatedBy" TEXT
);

-- Initialize default system settings
INSERT INTO "SystemSettings" ("id", "audioEnabled", "updatedAt") 
VALUES ('system', true, CURRENT_TIMESTAMP);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Scene" (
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
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSyncedAt" DATETIME,
    "lastSyncDirection" TEXT,
    "episodeLocationId" TEXT,
    "seriesItemId" TEXT,
    CONSTRAINT "Scene_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Scene_episodeLocationId_fkey" FOREIGN KEY ("episodeLocationId") REFERENCES "EpisodeLocation" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Scene_seriesItemId_fkey" FOREIGN KEY ("seriesItemId") REFERENCES "SeriesItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Scene" ("createdAt", "description", "episodeLocationId", "evidenceNote", "evidenceRefs", "id", "lastSyncDirection", "lastSyncedAt", "mood", "name", "order", "sceneReason", "seriesItemId", "storyId", "updatedAt") SELECT "createdAt", "description", "episodeLocationId", "evidenceNote", "evidenceRefs", "id", "lastSyncDirection", "lastSyncedAt", "mood", "name", "order", "sceneReason", "seriesItemId", "storyId", "updatedAt" FROM "Scene";
DROP TABLE "Scene";
ALTER TABLE "new_Scene" RENAME TO "Scene";
CREATE INDEX "Scene_storyId_order_idx" ON "Scene"("storyId", "order");
CREATE INDEX "Scene_episodeLocationId_idx" ON "Scene"("episodeLocationId");
CREATE INDEX "Scene_seriesItemId_idx" ON "Scene"("seriesItemId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

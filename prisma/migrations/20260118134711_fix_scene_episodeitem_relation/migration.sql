/*
  Warnings:

  - You are about to drop the column `episodeItemId` on the `Panel` table. All the data in the column will be lost.
  - You are about to drop the column `episodeItemId` on the `Scene` table. All the data in the column will be lost.
  - You are about to drop the column `seriesLocationId` on the `Scene` table. All the data in the column will be lost.

*/
-- CreateTable
CREATE TABLE "_EpisodeItemToPanel" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_EpisodeItemToPanel_A_fkey" FOREIGN KEY ("A") REFERENCES "EpisodeItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_EpisodeItemToPanel_B_fkey" FOREIGN KEY ("B") REFERENCES "Panel" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "_EpisodeItemToScene" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_EpisodeItemToScene_A_fkey" FOREIGN KEY ("A") REFERENCES "EpisodeItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_EpisodeItemToScene_B_fkey" FOREIGN KEY ("B") REFERENCES "Scene" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Migrate existing data from Scene.episodeItemId to _EpisodeItemToScene
INSERT INTO "_EpisodeItemToScene" ("A", "B")
SELECT "episodeItemId", "id"
FROM "Scene"
WHERE "episodeItemId" IS NOT NULL;

-- Migrate existing data from Panel.episodeItemId to _EpisodeItemToPanel
INSERT INTO "_EpisodeItemToPanel" ("A", "B")
SELECT "episodeItemId", "id"
FROM "Panel"
WHERE "episodeItemId" IS NOT NULL;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Panel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "episodeId" TEXT NOT NULL,
    "sceneId" TEXT,
    "order" INTEGER NOT NULL,
    "cameraType" TEXT,
    "cameraAngle" TEXT,
    "action" TEXT NOT NULL,
    "evidenceRefs" TEXT,
    "evidenceNote" TEXT,
    "shotReason" TEXT,
    "charactersOnScreen" TEXT,
    "characterConstraints" TEXT,
    "promptConstraints" TEXT,
    "emotion" TEXT,
    "rhythmTag" TEXT,
    "dialogue" TEXT,
    "imageUrl" TEXT,
    "imageData" BLOB,
    "imagePrompt" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "errorMessage" TEXT,
    "actionSemantic" TEXT,
    "fxConfig" TEXT,
    "sfxConfig" TEXT,
    "timeOfDay" TEXT,
    "focalLength" TEXT,
    "depthOfField" TEXT,
    "audioUrl" TEXT,
    "audioPrompt" TEXT,
    "videoUrl" TEXT,
    "aiVideoUrl" TEXT,
    "narration" TEXT,
    "videoDuration" REAL,
    "targetVideoDuration" REAL,
    "rawGenerationDuration" REAL,
    "editingBuffer" REAL,
    "durationLocked" BOOLEAN NOT NULL DEFAULT false,
    "cameraMotion" TEXT,
    "transitionType" TEXT,
    "soundDesignSpec" TEXT,
    "keyframes" TEXT,
    "motionPrompt" TEXT,
    "negativePrompt" TEXT,
    "shotSpecJson" TEXT,
    "videoModel" TEXT,
    "shotTimeline" TEXT,
    "shotTimelinePlanJson" TEXT,
    "shotTimelineGridImageUrl" TEXT,
    "shotTimelineUpdatedAt" DATETIME,
    "shotTimelineGridUpdatedAt" DATETIME,
    "timelineStart" REAL,
    "subtitleInTime" REAL,
    "subtitleOutTime" REAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "seriesItemId" TEXT,
    CONSTRAINT "Panel_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "Episode" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Panel_sceneId_fkey" FOREIGN KEY ("sceneId") REFERENCES "Scene" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Panel_seriesItemId_fkey" FOREIGN KEY ("seriesItemId") REFERENCES "SeriesItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Panel" ("action", "actionSemantic", "aiVideoUrl", "audioPrompt", "audioUrl", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "depthOfField", "dialogue", "durationLocked", "editingBuffer", "emotion", "episodeId", "errorMessage", "evidenceNote", "evidenceRefs", "focalLength", "fxConfig", "id", "imageData", "imagePrompt", "imageUrl", "keyframes", "motionPrompt", "narration", "negativePrompt", "order", "promptConstraints", "rawGenerationDuration", "rhythmTag", "sceneId", "seriesItemId", "sfxConfig", "shotReason", "shotSpecJson", "shotTimeline", "shotTimelineGridImageUrl", "shotTimelineGridUpdatedAt", "shotTimelinePlanJson", "shotTimelineUpdatedAt", "soundDesignSpec", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timeOfDay", "timelineStart", "transitionType", "updatedAt", "videoDuration", "videoModel", "videoUrl") SELECT "action", "actionSemantic", "aiVideoUrl", "audioPrompt", "audioUrl", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "depthOfField", "dialogue", "durationLocked", "editingBuffer", "emotion", "episodeId", "errorMessage", "evidenceNote", "evidenceRefs", "focalLength", "fxConfig", "id", "imageData", "imagePrompt", "imageUrl", "keyframes", "motionPrompt", "narration", "negativePrompt", "order", "promptConstraints", "rawGenerationDuration", "rhythmTag", "sceneId", "seriesItemId", "sfxConfig", "shotReason", "shotSpecJson", "shotTimeline", "shotTimelineGridImageUrl", "shotTimelineGridUpdatedAt", "shotTimelinePlanJson", "shotTimelineUpdatedAt", "soundDesignSpec", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timeOfDay", "timelineStart", "transitionType", "updatedAt", "videoDuration", "videoModel", "videoUrl" FROM "Panel";
DROP TABLE "Panel";
ALTER TABLE "new_Panel" RENAME TO "Panel";
CREATE INDEX "Panel_episodeId_order_idx" ON "Panel"("episodeId", "order");
CREATE INDEX "Panel_sceneId_idx" ON "Panel"("sceneId");
CREATE INDEX "Panel_seriesItemId_idx" ON "Panel"("seriesItemId");
CREATE TABLE "new_Scene" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "storyId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT,
    "description" TEXT NOT NULL,
    "mood" TEXT,
    "setting" TEXT,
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
INSERT INTO "new_Scene" ("createdAt", "description", "episodeLocationId", "evidenceNote", "evidenceRefs", "id", "lastSyncDirection", "lastSyncedAt", "mood", "name", "order", "sceneReason", "seriesItemId", "setting", "storyId", "updatedAt") SELECT "createdAt", "description", "episodeLocationId", "evidenceNote", "evidenceRefs", "id", "lastSyncDirection", "lastSyncedAt", "mood", "name", "order", "sceneReason", "seriesItemId", "setting", "storyId", "updatedAt" FROM "Scene";
DROP TABLE "Scene";
ALTER TABLE "new_Scene" RENAME TO "Scene";
CREATE INDEX "Scene_storyId_order_idx" ON "Scene"("storyId", "order");
CREATE INDEX "Scene_episodeLocationId_idx" ON "Scene"("episodeLocationId");
CREATE INDEX "Scene_seriesItemId_idx" ON "Scene"("seriesItemId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "_EpisodeItemToPanel_AB_unique" ON "_EpisodeItemToPanel"("A", "B");

-- CreateIndex
CREATE INDEX "_EpisodeItemToPanel_B_index" ON "_EpisodeItemToPanel"("B");

-- CreateIndex
CREATE UNIQUE INDEX "_EpisodeItemToScene_AB_unique" ON "_EpisodeItemToScene"("A", "B");

-- CreateIndex
CREATE INDEX "_EpisodeItemToScene_B_index" ON "_EpisodeItemToScene"("B");

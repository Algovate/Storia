-- CreateTable
CREATE TABLE "SeriesItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seriesId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "imageUrl" TEXT,
    "thumbnailUrl" TEXT,
    "imageData" BLOB,
    "isConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SeriesItem_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EpisodeItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "episodeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "imageUrl" TEXT,
    "thumbnailUrl" TEXT,
    "imageData" BLOB,
    "isConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "seriesItemId" TEXT,
    CONSTRAINT "EpisodeItem_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "Episode" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EpisodeItem_seriesItemId_fkey" FOREIGN KEY ("seriesItemId") REFERENCES "SeriesItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_EpisodeLocation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "episodeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "setting" TEXT,
    "mood" TEXT,
    "imageUrl" TEXT,
    "thumbnailUrl" TEXT,
    "imageData" BLOB,
    "isConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "seriesLocationId" TEXT,
    CONSTRAINT "EpisodeLocation_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "Episode" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EpisodeLocation_seriesLocationId_fkey" FOREIGN KEY ("seriesLocationId") REFERENCES "SeriesLocation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_EpisodeLocation" ("createdAt", "description", "episodeId", "id", "imageData", "imageUrl", "isConfirmed", "mood", "name", "setting", "thumbnailUrl", "updatedAt") SELECT "createdAt", "description", "episodeId", "id", "imageData", "imageUrl", "isConfirmed", "mood", "name", "setting", "thumbnailUrl", "updatedAt" FROM "EpisodeLocation";
DROP TABLE "EpisodeLocation";
ALTER TABLE "new_EpisodeLocation" RENAME TO "EpisodeLocation";
CREATE INDEX "EpisodeLocation_seriesLocationId_idx" ON "EpisodeLocation"("seriesLocationId");
CREATE INDEX "EpisodeLocation_episodeId_idx" ON "EpisodeLocation"("episodeId");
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
    "audioUrl" TEXT,
    "audioPrompt" TEXT,
    "videoUrl" TEXT,
    "aiVideoUrl" TEXT,
    "narration" TEXT,
    "videoDuration" REAL,
    "targetVideoDuration" REAL,
    "durationLocked" BOOLEAN NOT NULL DEFAULT false,
    "cameraMotion" TEXT,
    "transitionType" TEXT,
    "soundDesignSpec" TEXT,
    "keyframes" TEXT,
    "motionPrompt" TEXT,
    "negativePrompt" TEXT,
    "shotSpecJson" TEXT,
    "videoModel" TEXT,
    "timelineStart" REAL,
    "subtitleInTime" REAL,
    "subtitleOutTime" REAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "seriesItemId" TEXT,
    "episodeItemId" TEXT,
    CONSTRAINT "Panel_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "Episode" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Panel_sceneId_fkey" FOREIGN KEY ("sceneId") REFERENCES "Scene" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Panel_seriesItemId_fkey" FOREIGN KEY ("seriesItemId") REFERENCES "SeriesItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Panel_episodeItemId_fkey" FOREIGN KEY ("episodeItemId") REFERENCES "EpisodeItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Panel" ("action", "actionSemantic", "aiVideoUrl", "audioPrompt", "audioUrl", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "dialogue", "durationLocked", "emotion", "episodeId", "errorMessage", "evidenceNote", "evidenceRefs", "fxConfig", "id", "imageData", "imagePrompt", "imageUrl", "keyframes", "motionPrompt", "narration", "negativePrompt", "order", "promptConstraints", "rhythmTag", "sceneId", "sfxConfig", "shotReason", "shotSpecJson", "soundDesignSpec", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timelineStart", "transitionType", "updatedAt", "videoDuration", "videoModel", "videoUrl") SELECT "action", "actionSemantic", "aiVideoUrl", "audioPrompt", "audioUrl", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "dialogue", "durationLocked", "emotion", "episodeId", "errorMessage", "evidenceNote", "evidenceRefs", "fxConfig", "id", "imageData", "imagePrompt", "imageUrl", "keyframes", "motionPrompt", "narration", "negativePrompt", "order", "promptConstraints", "rhythmTag", "sceneId", "sfxConfig", "shotReason", "shotSpecJson", "soundDesignSpec", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timelineStart", "transitionType", "updatedAt", "videoDuration", "videoModel", "videoUrl" FROM "Panel";
DROP TABLE "Panel";
ALTER TABLE "new_Panel" RENAME TO "Panel";
CREATE INDEX "Panel_episodeId_order_idx" ON "Panel"("episodeId", "order");
CREATE INDEX "Panel_sceneId_idx" ON "Panel"("sceneId");
CREATE INDEX "Panel_seriesItemId_idx" ON "Panel"("seriesItemId");
CREATE INDEX "Panel_episodeItemId_idx" ON "Panel"("episodeItemId");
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
    "seriesLocationId" TEXT,
    "episodeLocationId" TEXT,
    "seriesItemId" TEXT,
    "episodeItemId" TEXT,
    CONSTRAINT "Scene_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Scene_seriesLocationId_fkey" FOREIGN KEY ("seriesLocationId") REFERENCES "SeriesLocation" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Scene_episodeLocationId_fkey" FOREIGN KEY ("episodeLocationId") REFERENCES "EpisodeLocation" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Scene_seriesItemId_fkey" FOREIGN KEY ("seriesItemId") REFERENCES "SeriesItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Scene_episodeItemId_fkey" FOREIGN KEY ("episodeItemId") REFERENCES "EpisodeItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Scene" ("createdAt", "description", "episodeLocationId", "evidenceNote", "evidenceRefs", "id", "lastSyncDirection", "lastSyncedAt", "mood", "name", "order", "sceneReason", "seriesLocationId", "setting", "storyId", "updatedAt") SELECT "createdAt", "description", "episodeLocationId", "evidenceNote", "evidenceRefs", "id", "lastSyncDirection", "lastSyncedAt", "mood", "name", "order", "sceneReason", "seriesLocationId", "setting", "storyId", "updatedAt" FROM "Scene";
DROP TABLE "Scene";
ALTER TABLE "new_Scene" RENAME TO "Scene";
CREATE INDEX "Scene_storyId_order_idx" ON "Scene"("storyId", "order");
CREATE INDEX "Scene_seriesLocationId_idx" ON "Scene"("seriesLocationId");
CREATE INDEX "Scene_episodeLocationId_idx" ON "Scene"("episodeLocationId");
CREATE INDEX "Scene_seriesItemId_idx" ON "Scene"("seriesItemId");
CREATE INDEX "Scene_episodeItemId_idx" ON "Scene"("episodeItemId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "SeriesItem_seriesId_idx" ON "SeriesItem"("seriesId");

-- CreateIndex
CREATE INDEX "EpisodeItem_seriesItemId_idx" ON "EpisodeItem"("seriesItemId");

-- CreateIndex
CREATE INDEX "EpisodeItem_episodeId_idx" ON "EpisodeItem"("episodeId");


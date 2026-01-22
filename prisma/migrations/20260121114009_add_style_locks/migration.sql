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
CREATE TABLE "new_Series" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "stylePreset" TEXT,
    "styleDetail" TEXT,
    "globalNegativePrompt" TEXT,
    "consistencyProfile" TEXT,
    "bgmConfig" TEXT,
    "narratorVoiceConfig" TEXT,
    "ttsModel" TEXT,
    "colorPalette" TEXT,
    "lightingStyle" TEXT,
    "textureStyle" TEXT,
    "dialogueRules" TEXT,
    "propsConfig" TEXT,
    "cinematicStyle" TEXT,
    "soraGenerationStyle" TEXT,
    "terminology" TEXT,
    "toneGuideline" TEXT,
    "productionLocks" TEXT,
    "qaChecks" TEXT,
    "imageResolution" TEXT,
    "targetDuration" INTEGER DEFAULT 90,
    "aspectRatio" TEXT NOT NULL DEFAULT '16:9',
    "videoResolution" TEXT,
    "imageGenModel" TEXT,
    "imageEditModel" TEXT,
    "highFidelityMode" BOOLEAN NOT NULL DEFAULT false,
    "videoModel" TEXT,
    "representationType" TEXT,
    "sandiaoMode" BOOLEAN NOT NULL DEFAULT false,
    "sanitizationConfig" TEXT,
    "productionStrategy" TEXT,
    "styleReferenceImages" TEXT,
    "styleLocks" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Series_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Series" ("aspectRatio", "bgmConfig", "cinematicStyle", "colorPalette", "consistencyProfile", "createdAt", "description", "dialogueRules", "globalNegativePrompt", "highFidelityMode", "id", "imageEditModel", "imageGenModel", "imageResolution", "lightingStyle", "name", "narratorVoiceConfig", "productionLocks", "productionStrategy", "propsConfig", "qaChecks", "representationType", "sandiaoMode", "sanitizationConfig", "soraGenerationStyle", "styleDetail", "stylePreset", "styleReferenceImages", "targetDuration", "terminology", "textureStyle", "toneGuideline", "ttsModel", "updatedAt", "userId", "videoModel", "videoResolution") SELECT "aspectRatio", "bgmConfig", "cinematicStyle", "colorPalette", "consistencyProfile", "createdAt", "description", "dialogueRules", "globalNegativePrompt", "highFidelityMode", "id", "imageEditModel", "imageGenModel", "imageResolution", "lightingStyle", "name", "narratorVoiceConfig", "productionLocks", "productionStrategy", "propsConfig", "qaChecks", "representationType", "sandiaoMode", "sanitizationConfig", "soraGenerationStyle", "styleDetail", "stylePreset", "styleReferenceImages", "targetDuration", "terminology", "textureStyle", "toneGuideline", "ttsModel", "updatedAt", "userId", "videoModel", "videoResolution" FROM "Series";
DROP TABLE "Series";
ALTER TABLE "new_Series" RENAME TO "Series";
CREATE INDEX "Series_userId_idx" ON "Series"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

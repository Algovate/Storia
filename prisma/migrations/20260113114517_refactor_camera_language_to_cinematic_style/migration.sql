/*
  Warnings:

  - You are about to drop the column `cameraLanguage` on the `Episode` table. All the data in the column will be lost.
  - You are about to drop the column `cameraLanguage` on the `Series` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Episode" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "seriesId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'INIT',
    "thumbnailUrl" TEXT,
    "thumbnailData" BLOB,
    "representationType" TEXT NOT NULL,
    "episodeNumber" INTEGER DEFAULT 1,
    "stylePreset" TEXT,
    "styleDetail" TEXT,
    "aspectRatio" TEXT NOT NULL DEFAULT '16:9',
    "videoModel" TEXT NOT NULL DEFAULT 'local-ffmpeg',
    "ttsModel" TEXT NOT NULL DEFAULT 'volcengine',
    "narratorVoiceConfig" TEXT,
    "narrationPreference" TEXT NOT NULL DEFAULT 'auto',
    "globalNegativePrompt" TEXT,
    "consistencyProfile" TEXT,
    "skipConsistencyCheck" BOOLEAN NOT NULL DEFAULT true,
    "autoExpandAction" BOOLEAN NOT NULL DEFAULT true,
    "fullMovieUrl" TEXT,
    "bgmConfig" TEXT,
    "audioDirectorPlan" TEXT,
    "audioDirectorAutoGenerateBgm" BOOLEAN NOT NULL DEFAULT true,
    "videoGenerationConfig" TEXT,
    "highFidelityMode" BOOLEAN NOT NULL DEFAULT false,
    "imageResolution" TEXT NOT NULL DEFAULT '1K',
    "imageGenModel" TEXT NOT NULL DEFAULT 'gemini',
    "imageEditModel" TEXT,
    "targetDuration" INTEGER DEFAULT 180,
    "sandiaoMode" BOOLEAN NOT NULL DEFAULT false,
    "seasonNumber" INTEGER,
    "arcName" TEXT,
    "sanitizationConfig" TEXT,
    "productionStrategy" TEXT,
    "colorPalette" TEXT,
    "lightingStyle" TEXT,
    "textureStyle" TEXT,
    "cinematicStyle" TEXT,
    "toneGuideline" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Episode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Episode_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Episode" ("arcName", "aspectRatio", "audioDirectorAutoGenerateBgm", "audioDirectorPlan", "autoExpandAction", "bgmConfig", "colorPalette", "consistencyProfile", "createdAt", "description", "episodeNumber", "fullMovieUrl", "globalNegativePrompt", "highFidelityMode", "id", "imageEditModel", "imageGenModel", "imageResolution", "lightingStyle", "name", "narrationPreference", "narratorVoiceConfig", "productionStrategy", "representationType", "sandiaoMode", "sanitizationConfig", "seasonNumber", "seriesId", "skipConsistencyCheck", "status", "styleDetail", "stylePreset", "targetDuration", "textureStyle", "thumbnailData", "thumbnailUrl", "toneGuideline", "ttsModel", "updatedAt", "userId", "videoGenerationConfig", "videoModel") SELECT "arcName", "aspectRatio", "audioDirectorAutoGenerateBgm", "audioDirectorPlan", "autoExpandAction", "bgmConfig", "colorPalette", "consistencyProfile", "createdAt", "description", "episodeNumber", "fullMovieUrl", "globalNegativePrompt", "highFidelityMode", "id", "imageEditModel", "imageGenModel", "imageResolution", "lightingStyle", "name", "narrationPreference", "narratorVoiceConfig", "productionStrategy", "representationType", "sandiaoMode", "sanitizationConfig", "seasonNumber", "seriesId", "skipConsistencyCheck", "status", "styleDetail", "stylePreset", "targetDuration", "textureStyle", "thumbnailData", "thumbnailUrl", "toneGuideline", "ttsModel", "updatedAt", "userId", "videoGenerationConfig", "videoModel" FROM "Episode";
DROP TABLE "Episode";
ALTER TABLE "new_Episode" RENAME TO "Episode";
CREATE INDEX "Episode_userId_idx" ON "Episode"("userId");
CREATE INDEX "Episode_seriesId_idx" ON "Episode"("seriesId");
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
    "terminology" TEXT,
    "toneGuideline" TEXT,
    "productionLocks" TEXT,
    "qaChecks" TEXT,
    "imageResolution" TEXT,
    "targetDuration" INTEGER DEFAULT 180,
    "aspectRatio" TEXT NOT NULL DEFAULT '16:9',
    "imageGenModel" TEXT,
    "imageEditModel" TEXT,
    "highFidelityMode" BOOLEAN NOT NULL DEFAULT false,
    "videoModel" TEXT,
    "representationType" TEXT,
    "sandiaoMode" BOOLEAN NOT NULL DEFAULT false,
    "sanitizationConfig" TEXT,
    "productionStrategy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Series_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Series" ("aspectRatio", "bgmConfig", "colorPalette", "consistencyProfile", "createdAt", "description", "dialogueRules", "globalNegativePrompt", "highFidelityMode", "id", "imageEditModel", "imageGenModel", "imageResolution", "lightingStyle", "name", "narratorVoiceConfig", "productionLocks", "productionStrategy", "propsConfig", "qaChecks", "representationType", "sandiaoMode", "sanitizationConfig", "styleDetail", "stylePreset", "targetDuration", "terminology", "textureStyle", "toneGuideline", "ttsModel", "updatedAt", "userId", "videoModel") SELECT "aspectRatio", "bgmConfig", "colorPalette", "consistencyProfile", "createdAt", "description", "dialogueRules", "globalNegativePrompt", "highFidelityMode", "id", "imageEditModel", "imageGenModel", "imageResolution", "lightingStyle", "name", "narratorVoiceConfig", "productionLocks", "productionStrategy", "propsConfig", "qaChecks", "representationType", "sandiaoMode", "sanitizationConfig", "styleDetail", "stylePreset", "targetDuration", "terminology", "textureStyle", "toneGuideline", "ttsModel", "updatedAt", "userId", "videoModel" FROM "Series";
DROP TABLE "Series";
ALTER TABLE "new_Series" RENAME TO "Series";
CREATE INDEX "Series_userId_idx" ON "Series"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

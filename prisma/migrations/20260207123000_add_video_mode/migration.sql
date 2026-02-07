-- AlterTable
ALTER TABLE "CharacterForm" ADD COLUMN "referenceVideoUrl" TEXT;

-- AlterTable
ALTER TABLE "series_character_forms" ADD COLUMN "referenceVideoUrl" TEXT;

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
    "videoResolution" TEXT,
    "videoModel" TEXT NOT NULL DEFAULT 'seedance-1-5-pro',
    "ttsModel" TEXT NOT NULL DEFAULT 'volcengine',
    "narratorVoiceConfig" TEXT,
    "narrationPreference" TEXT NOT NULL DEFAULT 'auto',
    "videoMode" TEXT NOT NULL DEFAULT 'narrative',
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
    "referenceStrategy" TEXT NOT NULL DEFAULT 'SINGLE_FRAME',
    "prependBlackFrame" BOOLEAN NOT NULL DEFAULT true,
    "editingBuffer" REAL DEFAULT 1.0,
    "effectiveDuration" INTEGER,
    "colorPalette" TEXT,
    "lightingStyle" TEXT,
    "textureStyle" TEXT,
    "cinematicStyle" TEXT,
    "soraGenerationStyle" TEXT,
    "toneGuideline" TEXT,
    "styleReferenceImages" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Episode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Episode_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Episode" ("arcName", "aspectRatio", "audioDirectorAutoGenerateBgm", "audioDirectorPlan", "autoExpandAction", "bgmConfig", "cinematicStyle", "colorPalette", "consistencyProfile", "createdAt", "description", "editingBuffer", "effectiveDuration", "episodeNumber", "fullMovieUrl", "globalNegativePrompt", "highFidelityMode", "id", "imageEditModel", "imageGenModel", "imageResolution", "lightingStyle", "name", "narrationPreference", "narratorVoiceConfig", "prependBlackFrame", "productionStrategy", "referenceStrategy", "representationType", "sandiaoMode", "sanitizationConfig", "seasonNumber", "seriesId", "skipConsistencyCheck", "soraGenerationStyle", "status", "styleDetail", "stylePreset", "styleReferenceImages", "targetDuration", "textureStyle", "thumbnailData", "thumbnailUrl", "toneGuideline", "ttsModel", "updatedAt", "userId", "videoGenerationConfig", "videoModel", "videoResolution") SELECT "arcName", "aspectRatio", "audioDirectorAutoGenerateBgm", "audioDirectorPlan", "autoExpandAction", "bgmConfig", "cinematicStyle", "colorPalette", "consistencyProfile", "createdAt", "description", "editingBuffer", "effectiveDuration", "episodeNumber", "fullMovieUrl", "globalNegativePrompt", "highFidelityMode", "id", "imageEditModel", "imageGenModel", "imageResolution", "lightingStyle", "name", "narrationPreference", "narratorVoiceConfig", "prependBlackFrame", "productionStrategy", "referenceStrategy", "representationType", "sandiaoMode", "sanitizationConfig", "seasonNumber", "seriesId", "skipConsistencyCheck", "soraGenerationStyle", "status", "styleDetail", "stylePreset", "styleReferenceImages", "targetDuration", "textureStyle", "thumbnailData", "thumbnailUrl", "toneGuideline", "ttsModel", "updatedAt", "userId", "videoGenerationConfig", "videoModel", "videoResolution" FROM "Episode";
DROP TABLE "Episode";
ALTER TABLE "new_Episode" RENAME TO "Episode";
CREATE INDEX "Episode_userId_idx" ON "Episode"("userId");
CREATE INDEX "Episode_seriesId_idx" ON "Episode"("seriesId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

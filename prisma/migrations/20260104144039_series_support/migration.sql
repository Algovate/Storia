-- CreateTable
CREATE TABLE "Series" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "stylePreset" TEXT,
    "styleDetail" TEXT,
    "globalNegativePrompt" TEXT,
    "consistencyProfile" TEXT,
    "bgmConfig" TEXT,
    "narratorVoiceConfig" TEXT,
    "imageResolution" TEXT,
    "imageGenModel" TEXT,
    "highFidelityMode" BOOLEAN NOT NULL DEFAULT false,
    "videoModel" TEXT,
    "representationType" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SeriesLocation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seriesId" TEXT NOT NULL,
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
    CONSTRAINT "SeriesLocation_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SeriesCharacter" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seriesId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "appearance" TEXT NOT NULL,
    "clothing" TEXT NOT NULL,
    "colors" TEXT NOT NULL,
    "personality" TEXT,
    "gender" TEXT,
    "ageRange" TEXT,
    "profession" TEXT,
    "storyRole" TEXT,
    "background" TEXT,
    "voiceConfig" TEXT,
    "imageUrl" TEXT,
    "thumbnailUrl" TEXT,
    "imageData" BLOB,
    "isConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SeriesCharacter_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Character" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "appearance" TEXT NOT NULL,
    "clothing" TEXT NOT NULL,
    "colors" TEXT NOT NULL,
    "personality" TEXT,
    "isMain" BOOLEAN NOT NULL DEFAULT false,
    "gender" TEXT,
    "ageRange" TEXT,
    "profession" TEXT,
    "storyRole" TEXT,
    "background" TEXT,
    "voiceId" TEXT,
    "voiceConfig" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "seriesCharacterId" TEXT,
    CONSTRAINT "Character_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Character_seriesCharacterId_fkey" FOREIGN KEY ("seriesCharacterId") REFERENCES "SeriesCharacter" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Character" ("ageRange", "appearance", "background", "clothing", "colors", "createdAt", "description", "gender", "id", "isMain", "name", "personality", "profession", "projectId", "storyRole", "updatedAt", "voiceConfig", "voiceId") SELECT "ageRange", "appearance", "background", "clothing", "colors", "createdAt", "description", "gender", "id", "isMain", "name", "personality", "profession", "projectId", "storyRole", "updatedAt", "voiceConfig", "voiceId" FROM "Character";
DROP TABLE "Character";
ALTER TABLE "new_Character" RENAME TO "Character";
CREATE INDEX "Character_projectId_idx" ON "Character"("projectId");
CREATE INDEX "Character_seriesCharacterId_idx" ON "Character"("seriesCharacterId");
CREATE TABLE "new_Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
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
    "fullMovieUrl" TEXT,
    "bgmConfig" TEXT,
    "audioDirectorPlan" TEXT,
    "audioDirectorAutoGenerateBgm" BOOLEAN NOT NULL DEFAULT true,
    "videoGenerationConfig" TEXT,
    "highFidelityMode" BOOLEAN NOT NULL DEFAULT false,
    "imageResolution" TEXT NOT NULL DEFAULT '1K',
    "imageGenModel" TEXT NOT NULL DEFAULT 'gemini',
    "targetDuration" INTEGER DEFAULT 180,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Project_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Project" ("aspectRatio", "audioDirectorAutoGenerateBgm", "audioDirectorPlan", "bgmConfig", "consistencyProfile", "createdAt", "description", "fullMovieUrl", "globalNegativePrompt", "highFidelityMode", "id", "imageGenModel", "imageResolution", "name", "narrationPreference", "narratorVoiceConfig", "representationType", "skipConsistencyCheck", "status", "styleDetail", "stylePreset", "targetDuration", "thumbnailData", "thumbnailUrl", "ttsModel", "updatedAt", "videoGenerationConfig", "videoModel") SELECT "aspectRatio", "audioDirectorAutoGenerateBgm", "audioDirectorPlan", "bgmConfig", "consistencyProfile", "createdAt", "description", "fullMovieUrl", "globalNegativePrompt", "highFidelityMode", "id", "imageGenModel", "imageResolution", "name", "narrationPreference", "narratorVoiceConfig", "representationType", "skipConsistencyCheck", "status", "styleDetail", "stylePreset", "targetDuration", "thumbnailData", "thumbnailUrl", "ttsModel", "updatedAt", "videoGenerationConfig", "videoModel" FROM "Project";
DROP TABLE "Project";
ALTER TABLE "new_Project" RENAME TO "Project";
CREATE INDEX "Project_seriesId_idx" ON "Project"("seriesId");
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
    "seriesLocationId" TEXT,
    CONSTRAINT "Scene_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Scene_seriesLocationId_fkey" FOREIGN KEY ("seriesLocationId") REFERENCES "SeriesLocation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Scene" ("createdAt", "description", "evidenceNote", "evidenceRefs", "id", "mood", "name", "order", "sceneReason", "setting", "storyId", "updatedAt") SELECT "createdAt", "description", "evidenceNote", "evidenceRefs", "id", "mood", "name", "order", "sceneReason", "setting", "storyId", "updatedAt" FROM "Scene";
DROP TABLE "Scene";
ALTER TABLE "new_Scene" RENAME TO "Scene";
CREATE INDEX "Scene_storyId_order_idx" ON "Scene"("storyId", "order");
CREATE INDEX "Scene_seriesLocationId_idx" ON "Scene"("seriesLocationId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "SeriesLocation_seriesId_idx" ON "SeriesLocation"("seriesId");

-- CreateIndex
CREATE INDEX "SeriesCharacter_seriesId_idx" ON "SeriesCharacter"("seriesId");

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'INIT',
    "thumbnailUrl" TEXT,
    "thumbnailData" BLOB,
    "representationType" TEXT NOT NULL,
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
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Project" ("aspectRatio", "audioDirectorPlan", "bgmConfig", "consistencyProfile", "createdAt", "description", "fullMovieUrl", "globalNegativePrompt", "highFidelityMode", "id", "imageGenModel", "imageResolution", "name", "narrationPreference", "narratorVoiceConfig", "representationType", "skipConsistencyCheck", "status", "styleDetail", "stylePreset", "targetDuration", "thumbnailData", "thumbnailUrl", "ttsModel", "updatedAt", "videoGenerationConfig", "videoModel") SELECT "aspectRatio", "audioDirectorPlan", "bgmConfig", "consistencyProfile", "createdAt", "description", "fullMovieUrl", "globalNegativePrompt", "highFidelityMode", "id", "imageGenModel", "imageResolution", "name", "narrationPreference", "narratorVoiceConfig", "representationType", "skipConsistencyCheck", "status", "styleDetail", "stylePreset", "targetDuration", "thumbnailData", "thumbnailUrl", "ttsModel", "updatedAt", "videoGenerationConfig", "videoModel" FROM "Project";
DROP TABLE "Project";
ALTER TABLE "new_Project" RENAME TO "Project";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

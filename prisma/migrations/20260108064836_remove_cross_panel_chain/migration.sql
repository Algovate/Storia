/*
  Warnings:

  - You are about to drop the column `endImageUrl` on the `Panel` table. All the data in the column will be lost.
  - You are about to drop the column `previousPanelId` on the `Panel` table. All the data in the column will be lost.
  - You are about to drop the column `useEndFrame` on the `Panel` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Episode" (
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
    "autoExpandAction" BOOLEAN NOT NULL DEFAULT true,
    "fullMovieUrl" TEXT,
    "bgmConfig" TEXT,
    "audioDirectorPlan" TEXT,
    "audioDirectorAutoGenerateBgm" BOOLEAN NOT NULL DEFAULT true,
    "videoGenerationConfig" TEXT,
    "highFidelityMode" BOOLEAN NOT NULL DEFAULT false,
    "imageResolution" TEXT NOT NULL DEFAULT '1K',
    "imageGenModel" TEXT NOT NULL DEFAULT 'gemini',
    "targetDuration" INTEGER DEFAULT 180,
    "seasonNumber" INTEGER,
    "arcName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Episode_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Episode" ("arcName", "aspectRatio", "audioDirectorAutoGenerateBgm", "audioDirectorPlan", "bgmConfig", "consistencyProfile", "createdAt", "description", "episodeNumber", "fullMovieUrl", "globalNegativePrompt", "highFidelityMode", "id", "imageGenModel", "imageResolution", "name", "narrationPreference", "narratorVoiceConfig", "representationType", "seasonNumber", "seriesId", "skipConsistencyCheck", "status", "styleDetail", "stylePreset", "targetDuration", "thumbnailData", "thumbnailUrl", "ttsModel", "updatedAt", "videoGenerationConfig", "videoModel") SELECT "arcName", "aspectRatio", "audioDirectorAutoGenerateBgm", "audioDirectorPlan", "bgmConfig", "consistencyProfile", "createdAt", "description", "episodeNumber", "fullMovieUrl", "globalNegativePrompt", "highFidelityMode", "id", "imageGenModel", "imageResolution", "name", "narrationPreference", "narratorVoiceConfig", "representationType", "seasonNumber", "seriesId", "skipConsistencyCheck", "status", "styleDetail", "stylePreset", "targetDuration", "thumbnailData", "thumbnailUrl", "ttsModel", "updatedAt", "videoGenerationConfig", "videoModel" FROM "Episode";
DROP TABLE "Episode";
ALTER TABLE "new_Episode" RENAME TO "Episode";
CREATE INDEX "Episode_seriesId_idx" ON "Episode"("seriesId");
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
    "sfxType" TEXT,
    "bgmMood" TEXT,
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
    CONSTRAINT "Panel_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "Episode" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Panel_sceneId_fkey" FOREIGN KEY ("sceneId") REFERENCES "Scene" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Panel" ("action", "actionSemantic", "aiVideoUrl", "audioPrompt", "audioUrl", "bgmMood", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "dialogue", "durationLocked", "emotion", "episodeId", "errorMessage", "evidenceNote", "evidenceRefs", "fxConfig", "id", "imageData", "imagePrompt", "imageUrl", "motionPrompt", "narration", "negativePrompt", "order", "promptConstraints", "rhythmTag", "sceneId", "sfxConfig", "sfxType", "shotReason", "shotSpecJson", "soundDesignSpec", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timelineStart", "transitionType", "updatedAt", "videoDuration", "videoModel", "videoUrl") SELECT "action", "actionSemantic", "aiVideoUrl", "audioPrompt", "audioUrl", "bgmMood", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "dialogue", "durationLocked", "emotion", "episodeId", "errorMessage", "evidenceNote", "evidenceRefs", "fxConfig", "id", "imageData", "imagePrompt", "imageUrl", "motionPrompt", "narration", "negativePrompt", "order", "promptConstraints", "rhythmTag", "sceneId", "sfxConfig", "sfxType", "shotReason", "shotSpecJson", "soundDesignSpec", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timelineStart", "transitionType", "updatedAt", "videoDuration", "videoModel", "videoUrl" FROM "Panel";
DROP TABLE "Panel";
ALTER TABLE "new_Panel" RENAME TO "Panel";
CREATE INDEX "Panel_episodeId_order_idx" ON "Panel"("episodeId", "order");
CREATE INDEX "Panel_sceneId_idx" ON "Panel"("sceneId");
CREATE TABLE "new_ReferenceImage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "thumbnailUrl" TEXT,
    "imageData" BLOB,
    "imageType" TEXT NOT NULL DEFAULT 'sheet',
    "isConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReferenceImage_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_ReferenceImage" ("characterId", "createdAt", "id", "imageData", "imageUrl", "isConfirmed", "thumbnailUrl") SELECT "characterId", "createdAt", "id", "imageData", "imageUrl", "isConfirmed", "thumbnailUrl" FROM "ReferenceImage";
DROP TABLE "ReferenceImage";
ALTER TABLE "new_ReferenceImage" RENAME TO "ReferenceImage";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

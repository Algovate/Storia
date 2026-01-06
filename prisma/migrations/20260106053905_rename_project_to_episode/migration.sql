/*
  Warnings:

  - You are about to drop the `Project` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the column `projectId` on the `AsyncTask` table. All the data in the column will be lost.
  - You are about to drop the column `projectId` on the `Character` table. All the data in the column will be lost.
  - You are about to drop the column `projectId` on the `CharacterStateSnapshot` table. All the data in the column will be lost.
  - You are about to drop the column `projectId` on the `EpisodeBrief` table. All the data in the column will be lost.
  - You are about to drop the column `projectId` on the `Panel` table. All the data in the column will be lost.
  - You are about to drop the column `projectId` on the `PlotThreadEpisode` table. All the data in the column will be lost.
  - You are about to drop the column `projectId` on the `Story` table. All the data in the column will be lost.
  - You are about to drop the column `projectId` on the `TimelineEvent` table. All the data in the column will be lost.
  - Added the required column `episodeId` to the `AsyncTask` table without a default value. This is not possible if the table is not empty.
  - Added the required column `episodeId` to the `Character` table without a default value. This is not possible if the table is not empty.
  - Added the required column `episodeId` to the `CharacterStateSnapshot` table without a default value. This is not possible if the table is not empty.
  - Added the required column `episodeId` to the `Panel` table without a default value. This is not possible if the table is not empty.
  - Added the required column `episodeId` to the `PlotThreadEpisode` table without a default value. This is not possible if the table is not empty.
  - Added the required column `episodeId` to the `Story` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "Project_seriesId_idx";

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "Project";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "Episode" (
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
    "seasonNumber" INTEGER,
    "arcName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Episode_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AsyncTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "episodeId" TEXT NOT NULL,
    "panelId" TEXT,
    "type" TEXT NOT NULL,
    "externalId" TEXT,
    "model" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "progress" INTEGER,
    "resultUrl" TEXT,
    "error" TEXT,
    "metadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AsyncTask_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "Episode" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AsyncTask_panelId_fkey" FOREIGN KEY ("panelId") REFERENCES "Panel" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_AsyncTask" ("createdAt", "error", "externalId", "id", "metadata", "model", "panelId", "progress", "resultUrl", "status", "type", "updatedAt") SELECT "createdAt", "error", "externalId", "id", "metadata", "model", "panelId", "progress", "resultUrl", "status", "type", "updatedAt" FROM "AsyncTask";
DROP TABLE "AsyncTask";
ALTER TABLE "new_AsyncTask" RENAME TO "AsyncTask";
CREATE INDEX "AsyncTask_episodeId_idx" ON "AsyncTask"("episodeId");
CREATE INDEX "AsyncTask_panelId_idx" ON "AsyncTask"("panelId");
CREATE INDEX "AsyncTask_status_idx" ON "AsyncTask"("status");
CREATE INDEX "AsyncTask_type_status_idx" ON "AsyncTask"("type", "status");
CREATE TABLE "new_Character" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "episodeId" TEXT NOT NULL,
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
    "lastSyncedAt" DATETIME,
    "lastSyncDirection" TEXT,
    "seriesCharacterId" TEXT,
    CONSTRAINT "Character_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "Episode" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Character_seriesCharacterId_fkey" FOREIGN KEY ("seriesCharacterId") REFERENCES "SeriesCharacter" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Character" ("ageRange", "appearance", "background", "clothing", "colors", "createdAt", "description", "gender", "id", "isMain", "lastSyncDirection", "lastSyncedAt", "name", "personality", "profession", "seriesCharacterId", "storyRole", "updatedAt", "voiceConfig", "voiceId") SELECT "ageRange", "appearance", "background", "clothing", "colors", "createdAt", "description", "gender", "id", "isMain", "lastSyncDirection", "lastSyncedAt", "name", "personality", "profession", "seriesCharacterId", "storyRole", "updatedAt", "voiceConfig", "voiceId" FROM "Character";
DROP TABLE "Character";
ALTER TABLE "new_Character" RENAME TO "Character";
CREATE INDEX "Character_episodeId_idx" ON "Character"("episodeId");
CREATE INDEX "Character_seriesCharacterId_idx" ON "Character"("seriesCharacterId");
CREATE TABLE "new_CharacterStateSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "episodeId" TEXT NOT NULL,
    "episodeOrder" INTEGER NOT NULL,
    "knowledgeState" TEXT,
    "relationships" TEXT,
    "emotionalState" TEXT,
    "physicalState" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_CharacterStateSnapshot" ("characterId", "createdAt", "emotionalState", "episodeOrder", "id", "knowledgeState", "physicalState", "relationships") SELECT "characterId", "createdAt", "emotionalState", "episodeOrder", "id", "knowledgeState", "physicalState", "relationships" FROM "CharacterStateSnapshot";
DROP TABLE "CharacterStateSnapshot";
ALTER TABLE "new_CharacterStateSnapshot" RENAME TO "CharacterStateSnapshot";
CREATE INDEX "CharacterStateSnapshot_episodeId_idx" ON "CharacterStateSnapshot"("episodeId");
CREATE UNIQUE INDEX "CharacterStateSnapshot_characterId_episodeId_key" ON "CharacterStateSnapshot"("characterId", "episodeId");
CREATE TABLE "new_EpisodeBrief" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seriesId" TEXT NOT NULL,
    "outlineId" TEXT NOT NULL,
    "episodeId" TEXT,
    "episodeNumber" INTEGER NOT NULL,
    "title" TEXT,
    "synopsis" TEXT NOT NULL,
    "goal" TEXT,
    "hook" TEXT,
    "cliffhanger" TEXT,
    "plotThreadActions" TEXT,
    "focusCharacters" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EpisodeBrief_outlineId_fkey" FOREIGN KEY ("outlineId") REFERENCES "SeriesOutline" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_EpisodeBrief" ("cliffhanger", "createdAt", "episodeNumber", "focusCharacters", "goal", "hook", "id", "outlineId", "plotThreadActions", "seriesId", "status", "synopsis", "title", "updatedAt") SELECT "cliffhanger", "createdAt", "episodeNumber", "focusCharacters", "goal", "hook", "id", "outlineId", "plotThreadActions", "seriesId", "status", "synopsis", "title", "updatedAt" FROM "EpisodeBrief";
DROP TABLE "EpisodeBrief";
ALTER TABLE "new_EpisodeBrief" RENAME TO "EpisodeBrief";
CREATE INDEX "EpisodeBrief_seriesId_episodeNumber_idx" ON "EpisodeBrief"("seriesId", "episodeNumber");
CREATE INDEX "EpisodeBrief_outlineId_idx" ON "EpisodeBrief"("outlineId");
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
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "errorMessage" TEXT,
    "previousPanelId" TEXT,
    "actionSemantic" TEXT,
    "fxConfig" TEXT,
    "sfxConfig" TEXT,
    "audioUrl" TEXT,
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
    "endImageUrl" TEXT,
    "useEndFrame" BOOLEAN NOT NULL DEFAULT false,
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
INSERT INTO "new_Panel" ("action", "actionSemantic", "aiVideoUrl", "audioUrl", "bgmMood", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "dialogue", "durationLocked", "emotion", "endImageUrl", "errorMessage", "evidenceNote", "evidenceRefs", "fxConfig", "id", "imageData", "imageUrl", "motionPrompt", "narration", "negativePrompt", "order", "previousPanelId", "promptConstraints", "rhythmTag", "sceneId", "sfxConfig", "sfxType", "shotReason", "shotSpecJson", "soundDesignSpec", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timelineStart", "transitionType", "updatedAt", "useEndFrame", "videoDuration", "videoModel", "videoUrl") SELECT "action", "actionSemantic", "aiVideoUrl", "audioUrl", "bgmMood", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "dialogue", "durationLocked", "emotion", "endImageUrl", "errorMessage", "evidenceNote", "evidenceRefs", "fxConfig", "id", "imageData", "imageUrl", "motionPrompt", "narration", "negativePrompt", "order", "previousPanelId", "promptConstraints", "rhythmTag", "sceneId", "sfxConfig", "sfxType", "shotReason", "shotSpecJson", "soundDesignSpec", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timelineStart", "transitionType", "updatedAt", "useEndFrame", "videoDuration", "videoModel", "videoUrl" FROM "Panel";
DROP TABLE "Panel";
ALTER TABLE "new_Panel" RENAME TO "Panel";
CREATE INDEX "Panel_episodeId_order_idx" ON "Panel"("episodeId", "order");
CREATE INDEX "Panel_sceneId_idx" ON "Panel"("sceneId");
CREATE TABLE "new_PlotThreadEpisode" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "plotThreadId" TEXT NOT NULL,
    "episodeId" TEXT NOT NULL,
    "touchType" TEXT NOT NULL,
    "significance" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlotThreadEpisode_plotThreadId_fkey" FOREIGN KEY ("plotThreadId") REFERENCES "PlotThread" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_PlotThreadEpisode" ("createdAt", "id", "notes", "plotThreadId", "significance", "touchType") SELECT "createdAt", "id", "notes", "plotThreadId", "significance", "touchType" FROM "PlotThreadEpisode";
DROP TABLE "PlotThreadEpisode";
ALTER TABLE "new_PlotThreadEpisode" RENAME TO "PlotThreadEpisode";
CREATE INDEX "PlotThreadEpisode_episodeId_idx" ON "PlotThreadEpisode"("episodeId");
CREATE UNIQUE INDEX "PlotThreadEpisode_plotThreadId_episodeId_key" ON "PlotThreadEpisode"("plotThreadId", "episodeId");
CREATE TABLE "new_Story" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "episodeId" TEXT NOT NULL,
    "rawText" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Story_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "Episode" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Story" ("createdAt", "id", "rawText", "updatedAt") SELECT "createdAt", "id", "rawText", "updatedAt" FROM "Story";
DROP TABLE "Story";
ALTER TABLE "new_Story" RENAME TO "Story";
CREATE UNIQUE INDEX "Story_episodeId_key" ON "Story"("episodeId");
CREATE TABLE "new_TimelineEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seriesId" TEXT NOT NULL,
    "episodeId" TEXT,
    "sceneId" TEXT,
    "eventTime" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "characterIds" TEXT,
    "locationId" TEXT,
    "isFlashback" BOOLEAN NOT NULL DEFAULT false,
    "isFlashforward" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TimelineEvent_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_TimelineEvent" ("characterIds", "createdAt", "description", "eventTime", "id", "isFlashback", "isFlashforward", "locationId", "sceneId", "seriesId", "sortOrder", "title", "updatedAt") SELECT "characterIds", "createdAt", "description", "eventTime", "id", "isFlashback", "isFlashforward", "locationId", "sceneId", "seriesId", "sortOrder", "title", "updatedAt" FROM "TimelineEvent";
DROP TABLE "TimelineEvent";
ALTER TABLE "new_TimelineEvent" RENAME TO "TimelineEvent";
CREATE INDEX "TimelineEvent_seriesId_sortOrder_idx" ON "TimelineEvent"("seriesId", "sortOrder");
CREATE INDEX "TimelineEvent_episodeId_idx" ON "TimelineEvent"("episodeId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Episode_seriesId_idx" ON "Episode"("seriesId");

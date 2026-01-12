-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "password" TEXT,
    "image" TEXT,
    "emailVerified" DATETIME,
    "role" TEXT NOT NULL DEFAULT 'user',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,
    CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" DATETIME NOT NULL,
    CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "VerificationToken" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "EpisodeLocation" (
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
    CONSTRAINT "EpisodeLocation_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "Episode" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DirectorAuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "episodeId" TEXT NOT NULL,
    "panelId" TEXT,
    "type" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "input" TEXT,
    "output" TEXT,
    "metadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DirectorAuditLog_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "Episode" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DirectorAuditLog_panelId_fkey" FOREIGN KEY ("panelId") REFERENCES "Panel" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Episode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Episode_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Episode" ("arcName", "aspectRatio", "audioDirectorAutoGenerateBgm", "audioDirectorPlan", "autoExpandAction", "bgmConfig", "consistencyProfile", "createdAt", "description", "episodeNumber", "fullMovieUrl", "globalNegativePrompt", "highFidelityMode", "id", "imageEditModel", "imageGenModel", "imageResolution", "name", "narrationPreference", "narratorVoiceConfig", "representationType", "sandiaoMode", "sanitizationConfig", "seasonNumber", "seriesId", "skipConsistencyCheck", "status", "styleDetail", "stylePreset", "targetDuration", "thumbnailData", "thumbnailUrl", "ttsModel", "updatedAt", "videoGenerationConfig", "videoModel") SELECT "arcName", "aspectRatio", "audioDirectorAutoGenerateBgm", "audioDirectorPlan", "autoExpandAction", "bgmConfig", "consistencyProfile", "createdAt", "description", "episodeNumber", "fullMovieUrl", "globalNegativePrompt", "highFidelityMode", "id", "imageEditModel", "imageGenModel", "imageResolution", "name", "narrationPreference", "narratorVoiceConfig", "representationType", "sandiaoMode", "sanitizationConfig", "seasonNumber", "seriesId", "skipConsistencyCheck", "status", "styleDetail", "stylePreset", "targetDuration", "thumbnailData", "thumbnailUrl", "ttsModel", "updatedAt", "videoGenerationConfig", "videoModel" FROM "Episode";
DROP TABLE "Episode";
ALTER TABLE "new_Episode" RENAME TO "Episode";
CREATE INDEX "Episode_userId_idx" ON "Episode"("userId");
CREATE INDEX "Episode_seriesId_idx" ON "Episode"("seriesId");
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
    CONSTRAINT "Scene_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Scene_seriesLocationId_fkey" FOREIGN KEY ("seriesLocationId") REFERENCES "SeriesLocation" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Scene_episodeLocationId_fkey" FOREIGN KEY ("episodeLocationId") REFERENCES "EpisodeLocation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Scene" ("createdAt", "description", "evidenceNote", "evidenceRefs", "id", "lastSyncDirection", "lastSyncedAt", "mood", "name", "order", "sceneReason", "seriesLocationId", "setting", "storyId", "updatedAt") SELECT "createdAt", "description", "evidenceNote", "evidenceRefs", "id", "lastSyncDirection", "lastSyncedAt", "mood", "name", "order", "sceneReason", "seriesLocationId", "setting", "storyId", "updatedAt" FROM "Scene";
DROP TABLE "Scene";
ALTER TABLE "new_Scene" RENAME TO "Scene";
CREATE INDEX "Scene_storyId_order_idx" ON "Scene"("storyId", "order");
CREATE INDEX "Scene_seriesLocationId_idx" ON "Scene"("seriesLocationId");
CREATE INDEX "Scene_episodeLocationId_idx" ON "Scene"("episodeLocationId");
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
    "cameraLanguage" TEXT,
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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Series_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Series" ("bgmConfig", "cameraLanguage", "colorPalette", "consistencyProfile", "createdAt", "description", "dialogueRules", "globalNegativePrompt", "highFidelityMode", "id", "imageEditModel", "imageGenModel", "imageResolution", "lightingStyle", "name", "narratorVoiceConfig", "productionLocks", "propsConfig", "qaChecks", "representationType", "sandiaoMode", "sanitizationConfig", "styleDetail", "stylePreset", "terminology", "textureStyle", "toneGuideline", "ttsModel", "updatedAt", "videoModel") SELECT "bgmConfig", "cameraLanguage", "colorPalette", "consistencyProfile", "createdAt", "description", "dialogueRules", "globalNegativePrompt", "highFidelityMode", "id", "imageEditModel", "imageGenModel", "imageResolution", "lightingStyle", "name", "narratorVoiceConfig", "productionLocks", "propsConfig", "qaChecks", "representationType", "sandiaoMode", "sanitizationConfig", "styleDetail", "stylePreset", "terminology", "textureStyle", "toneGuideline", "ttsModel", "updatedAt", "videoModel" FROM "Series";
DROP TABLE "Series";
ALTER TABLE "new_Series" RENAME TO "Series";
CREATE INDEX "Series_userId_idx" ON "Series"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Account_userId_idx" ON "Account"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Account_provider_providerAccountId_key" ON "Account"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_token_key" ON "VerificationToken"("token");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_identifier_token_key" ON "VerificationToken"("identifier", "token");

-- CreateIndex
CREATE INDEX "EpisodeLocation_episodeId_idx" ON "EpisodeLocation"("episodeId");

-- CreateIndex
CREATE INDEX "DirectorAuditLog_episodeId_idx" ON "DirectorAuditLog"("episodeId");

-- CreateIndex
CREATE INDEX "DirectorAuditLog_type_idx" ON "DirectorAuditLog"("type");

-- CreateIndex
CREATE INDEX "DirectorAuditLog_createdAt_idx" ON "DirectorAuditLog"("createdAt");

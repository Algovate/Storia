/*
  Warnings:

  - You are about to drop the column `faceSheetImageUrl` on the `CharacterForm` table. All the data in the column will be lost.
  - You are about to drop the column `faceSheetImageUrl` on the `series_character_forms` table. All the data in the column will be lost.

*/
-- CreateTable
CREATE TABLE "Shot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sceneId" TEXT NOT NULL,
    "panelId" TEXT,
    "order" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "dialogue" TEXT,
    "emotion" TEXT,
    "characters" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Shot_sceneId_fkey" FOREIGN KEY ("sceneId") REFERENCES "Scene" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Shot_panelId_fkey" FOREIGN KEY ("panelId") REFERENCES "Panel" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CharacterForm" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "appearance" TEXT NOT NULL,
    "clothing" TEXT NOT NULL,
    "colors" TEXT NOT NULL,
    "personality" TEXT,
    "threeViewImageUrl" TEXT,
    "referenceVideoUrl" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CharacterForm_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_CharacterForm" ("appearance", "characterId", "clothing", "colors", "createdAt", "description", "id", "name", "order", "personality", "referenceVideoUrl", "threeViewImageUrl", "updatedAt") SELECT "appearance", "characterId", "clothing", "colors", "createdAt", "description", "id", "name", "order", "personality", "referenceVideoUrl", "threeViewImageUrl", "updatedAt" FROM "CharacterForm";
DROP TABLE "CharacterForm";
ALTER TABLE "new_CharacterForm" RENAME TO "CharacterForm";
CREATE INDEX "CharacterForm_characterId_idx" ON "CharacterForm"("characterId");
CREATE UNIQUE INDEX "CharacterForm_characterId_name_key" ON "CharacterForm"("characterId", "name");
CREATE TABLE "new_Panel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "episodeId" TEXT NOT NULL,
    "sceneId" TEXT,
    "order" INTEGER NOT NULL,
    "shotCompressionStrategy" TEXT NOT NULL DEFAULT 'MERGE_SINGLE',
    "cameraType" TEXT,
    "cameraAngle" TEXT,
    "action" TEXT NOT NULL,
    "evidenceRefs" TEXT,
    "evidenceNote" TEXT,
    "shotReason" TEXT,
    "charactersOnScreen" TEXT,
    "itemsOnScreen" TEXT,
    "characterConstraints" TEXT,
    "promptConstraints" TEXT,
    "emotion" TEXT,
    "rhythmTag" TEXT,
    "dialogue" TEXT,
    "dialogueSpeakerName" TEXT,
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
    "startFrameDescription" TEXT,
    "audioUrl" TEXT,
    "audioPrompt" TEXT,
    "videoUrl" TEXT,
    "aiVideoUrl" TEXT,
    "videoDuration" REAL,
    "targetVideoDuration" REAL,
    "rawGenerationDuration" REAL,
    "editingBuffer" REAL,
    "durationLocked" BOOLEAN NOT NULL DEFAULT false,
    "cameraMotion" TEXT,
    "transitionType" TEXT,
    "autoLinkEndFrame" BOOLEAN NOT NULL DEFAULT true,
    "soundDesignSpec" TEXT,
    "keyframes" TEXT,
    "motionPrompt" TEXT,
    "negativePrompt" TEXT,
    "shotSpecJson" TEXT,
    "videoModel" TEXT,
    "imageGenModel" TEXT,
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
    "selectedImageGenerationId" TEXT,
    "selectedVideoGenerationId" TEXT,
    "selectedAiVideoGenerationId" TEXT,
    "seriesItemId" TEXT,
    CONSTRAINT "Panel_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "Episode" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Panel_sceneId_fkey" FOREIGN KEY ("sceneId") REFERENCES "Scene" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Panel_selectedImageGenerationId_fkey" FOREIGN KEY ("selectedImageGenerationId") REFERENCES "GenerationHistory" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Panel_selectedVideoGenerationId_fkey" FOREIGN KEY ("selectedVideoGenerationId") REFERENCES "GenerationHistory" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Panel_selectedAiVideoGenerationId_fkey" FOREIGN KEY ("selectedAiVideoGenerationId") REFERENCES "GenerationHistory" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Panel_seriesItemId_fkey" FOREIGN KEY ("seriesItemId") REFERENCES "SeriesItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Panel" ("action", "actionSemantic", "aiVideoUrl", "audioPrompt", "audioUrl", "autoLinkEndFrame", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "depthOfField", "dialogue", "dialogueSpeakerName", "durationLocked", "editingBuffer", "emotion", "episodeId", "errorMessage", "evidenceNote", "evidenceRefs", "focalLength", "fxConfig", "id", "imageData", "imageGenModel", "imagePrompt", "imageUrl", "itemsOnScreen", "keyframes", "motionPrompt", "negativePrompt", "order", "promptConstraints", "rawGenerationDuration", "rhythmTag", "sceneId", "selectedAiVideoGenerationId", "selectedImageGenerationId", "selectedVideoGenerationId", "seriesItemId", "sfxConfig", "shotReason", "shotSpecJson", "shotTimeline", "shotTimelineGridImageUrl", "shotTimelineGridUpdatedAt", "shotTimelinePlanJson", "shotTimelineUpdatedAt", "soundDesignSpec", "startFrameDescription", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timeOfDay", "timelineStart", "transitionType", "updatedAt", "videoDuration", "videoModel", "videoUrl") SELECT "action", "actionSemantic", "aiVideoUrl", "audioPrompt", "audioUrl", "autoLinkEndFrame", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "depthOfField", "dialogue", "dialogueSpeakerName", "durationLocked", "editingBuffer", "emotion", "episodeId", "errorMessage", "evidenceNote", "evidenceRefs", "focalLength", "fxConfig", "id", "imageData", "imageGenModel", "imagePrompt", "imageUrl", "itemsOnScreen", "keyframes", "motionPrompt", "negativePrompt", "order", "promptConstraints", "rawGenerationDuration", "rhythmTag", "sceneId", "selectedAiVideoGenerationId", "selectedImageGenerationId", "selectedVideoGenerationId", "seriesItemId", "sfxConfig", "shotReason", "shotSpecJson", "shotTimeline", "shotTimelineGridImageUrl", "shotTimelineGridUpdatedAt", "shotTimelinePlanJson", "shotTimelineUpdatedAt", "soundDesignSpec", "startFrameDescription", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timeOfDay", "timelineStart", "transitionType", "updatedAt", "videoDuration", "videoModel", "videoUrl" FROM "Panel";
DROP TABLE "Panel";
ALTER TABLE "new_Panel" RENAME TO "Panel";
CREATE INDEX "Panel_episodeId_order_idx" ON "Panel"("episodeId", "order");
CREATE INDEX "Panel_sceneId_idx" ON "Panel"("sceneId");
CREATE INDEX "Panel_seriesItemId_idx" ON "Panel"("seriesItemId");
CREATE TABLE "new_series_character_forms" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "appearance" TEXT NOT NULL,
    "clothing" TEXT NOT NULL,
    "colors" TEXT NOT NULL,
    "personality" TEXT,
    "threeViewImageUrl" TEXT,
    "referenceVideoUrl" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "series_character_forms_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "SeriesCharacter" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_series_character_forms" ("appearance", "characterId", "clothing", "colors", "createdAt", "description", "id", "isDefault", "name", "order", "personality", "referenceVideoUrl", "threeViewImageUrl", "updatedAt") SELECT "appearance", "characterId", "clothing", "colors", "createdAt", "description", "id", "isDefault", "name", "order", "personality", "referenceVideoUrl", "threeViewImageUrl", "updatedAt" FROM "series_character_forms";
DROP TABLE "series_character_forms";
ALTER TABLE "new_series_character_forms" RENAME TO "series_character_forms";
CREATE INDEX "series_character_forms_characterId_idx" ON "series_character_forms"("characterId");
CREATE UNIQUE INDEX "series_character_forms_characterId_name_key" ON "series_character_forms"("characterId", "name");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Shot_sceneId_idx" ON "Shot"("sceneId");

-- CreateIndex
CREATE INDEX "Shot_panelId_idx" ON "Shot"("panelId");

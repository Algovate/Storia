/*
  Warnings:

  - You are about to drop the column `narration` on the `Panel` table. All the data in the column will be lost.
  - You are about to drop the column `imageUrl` on the `SeriesCharacter` table. All the data in the column will be lost.
  - You are about to drop the column `thumbnailUrl` on the `SeriesCharacter` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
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
    "itemsOnScreen" TEXT,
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
INSERT INTO "new_Panel" ("action", "actionSemantic", "aiVideoUrl", "audioPrompt", "audioUrl", "autoLinkEndFrame", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "depthOfField", "dialogue", "durationLocked", "editingBuffer", "emotion", "episodeId", "errorMessage", "evidenceNote", "evidenceRefs", "focalLength", "fxConfig", "id", "imageData", "imageGenModel", "imagePrompt", "imageUrl", "itemsOnScreen", "keyframes", "motionPrompt", "negativePrompt", "order", "promptConstraints", "rawGenerationDuration", "rhythmTag", "sceneId", "selectedAiVideoGenerationId", "selectedImageGenerationId", "selectedVideoGenerationId", "seriesItemId", "sfxConfig", "shotReason", "shotSpecJson", "shotTimeline", "shotTimelineGridImageUrl", "shotTimelineGridUpdatedAt", "shotTimelinePlanJson", "shotTimelineUpdatedAt", "soundDesignSpec", "startFrameDescription", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timeOfDay", "timelineStart", "transitionType", "updatedAt", "videoDuration", "videoModel", "videoUrl") SELECT "action", "actionSemantic", "aiVideoUrl", "audioPrompt", "audioUrl", "autoLinkEndFrame", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "depthOfField", "dialogue", "durationLocked", "editingBuffer", "emotion", "episodeId", "errorMessage", "evidenceNote", "evidenceRefs", "focalLength", "fxConfig", "id", "imageData", "imageGenModel", "imagePrompt", "imageUrl", "itemsOnScreen", "keyframes", "motionPrompt", "negativePrompt", "order", "promptConstraints", "rawGenerationDuration", "rhythmTag", "sceneId", "selectedAiVideoGenerationId", "selectedImageGenerationId", "selectedVideoGenerationId", "seriesItemId", "sfxConfig", "shotReason", "shotSpecJson", "shotTimeline", "shotTimelineGridImageUrl", "shotTimelineGridUpdatedAt", "shotTimelinePlanJson", "shotTimelineUpdatedAt", "soundDesignSpec", "startFrameDescription", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timeOfDay", "timelineStart", "transitionType", "updatedAt", "videoDuration", "videoModel", "videoUrl" FROM "Panel";
DROP TABLE "Panel";
ALTER TABLE "new_Panel" RENAME TO "Panel";
CREATE INDEX "Panel_episodeId_order_idx" ON "Panel"("episodeId", "order");
CREATE INDEX "Panel_sceneId_idx" ON "Panel"("sceneId");
CREATE INDEX "Panel_seriesItemId_idx" ON "Panel"("seriesItemId");
CREATE TABLE "new_SeriesCharacter" (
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
    "imageData" BLOB,
    "isConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "imageType" TEXT,
    "imagesJson" TEXT,
    "formsJson" TEXT,
    "defaultFormId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SeriesCharacter_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SeriesCharacter_defaultFormId_fkey" FOREIGN KEY ("defaultFormId") REFERENCES "series_character_forms" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_SeriesCharacter" ("ageRange", "appearance", "background", "clothing", "colors", "createdAt", "defaultFormId", "description", "formsJson", "gender", "id", "imageData", "imageType", "imagesJson", "isConfirmed", "name", "personality", "profession", "seriesId", "storyRole", "updatedAt", "voiceConfig") SELECT "ageRange", "appearance", "background", "clothing", "colors", "createdAt", "defaultFormId", "description", "formsJson", "gender", "id", "imageData", "imageType", "imagesJson", "isConfirmed", "name", "personality", "profession", "seriesId", "storyRole", "updatedAt", "voiceConfig" FROM "SeriesCharacter";
DROP TABLE "SeriesCharacter";
ALTER TABLE "new_SeriesCharacter" RENAME TO "SeriesCharacter";
CREATE UNIQUE INDEX "SeriesCharacter_defaultFormId_key" ON "SeriesCharacter"("defaultFormId");
CREATE INDEX "SeriesCharacter_seriesId_idx" ON "SeriesCharacter"("seriesId");
CREATE INDEX "SeriesCharacter_defaultFormId_idx" ON "SeriesCharacter"("defaultFormId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

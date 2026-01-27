/*
  Warnings:

  - You are about to drop the `ReferenceImage` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the column `voiceId` on the `Character` table. All the data in the column will be lost.
  - You are about to drop the column `isDefault` on the `CharacterForm` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "CharacterFormReferenceImage" ADD COLUMN "metadata" TEXT;

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "ReferenceImage";
PRAGMA foreign_keys=on;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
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
    "voiceConfig" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "lastSyncedAt" DATETIME,
    "lastSyncDirection" TEXT,
    "seriesCharacterId" TEXT,
    "defaultFormId" TEXT,
    CONSTRAINT "Character_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "Episode" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Character_seriesCharacterId_fkey" FOREIGN KEY ("seriesCharacterId") REFERENCES "SeriesCharacter" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Character_defaultFormId_fkey" FOREIGN KEY ("defaultFormId") REFERENCES "CharacterForm" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Character" ("ageRange", "appearance", "background", "clothing", "colors", "createdAt", "description", "episodeId", "gender", "id", "isMain", "lastSyncDirection", "lastSyncedAt", "name", "personality", "profession", "seriesCharacterId", "storyRole", "updatedAt", "voiceConfig") SELECT "ageRange", "appearance", "background", "clothing", "colors", "createdAt", "description", "episodeId", "gender", "id", "isMain", "lastSyncDirection", "lastSyncedAt", "name", "personality", "profession", "seriesCharacterId", "storyRole", "updatedAt", "voiceConfig" FROM "Character";
DROP TABLE "Character";
ALTER TABLE "new_Character" RENAME TO "Character";
CREATE UNIQUE INDEX "Character_defaultFormId_key" ON "Character"("defaultFormId");
CREATE INDEX "Character_episodeId_idx" ON "Character"("episodeId");
CREATE INDEX "Character_seriesCharacterId_idx" ON "Character"("seriesCharacterId");
CREATE TABLE "new_CharacterForm" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "appearance" TEXT NOT NULL,
    "clothing" TEXT NOT NULL,
    "colors" TEXT NOT NULL,
    "threeViewImageUrl" TEXT,
    "faceSheetImageUrl" TEXT,
    "itemDesignImageUrl" TEXT,
    "actionPoseImageUrl" TEXT,
    "outfitDesignImageUrl" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CharacterForm_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_CharacterForm" ("appearance", "characterId", "clothing", "colors", "createdAt", "description", "id", "name", "order", "updatedAt") SELECT "appearance", "characterId", "clothing", "colors", "createdAt", "description", "id", "name", "order", "updatedAt" FROM "CharacterForm";
DROP TABLE "CharacterForm";
ALTER TABLE "new_CharacterForm" RENAME TO "CharacterForm";
CREATE INDEX "CharacterForm_characterId_idx" ON "CharacterForm"("characterId");
CREATE UNIQUE INDEX "CharacterForm_characterId_name_key" ON "CharacterForm"("characterId", "name");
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
    "narration" TEXT,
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
INSERT INTO "new_Panel" ("action", "actionSemantic", "aiVideoUrl", "audioPrompt", "audioUrl", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "depthOfField", "dialogue", "durationLocked", "editingBuffer", "emotion", "episodeId", "errorMessage", "evidenceNote", "evidenceRefs", "focalLength", "fxConfig", "id", "imageData", "imageGenModel", "imagePrompt", "imageUrl", "itemsOnScreen", "keyframes", "motionPrompt", "narration", "negativePrompt", "order", "promptConstraints", "rawGenerationDuration", "rhythmTag", "sceneId", "selectedAiVideoGenerationId", "selectedImageGenerationId", "selectedVideoGenerationId", "seriesItemId", "sfxConfig", "shotReason", "shotSpecJson", "shotTimeline", "shotTimelineGridImageUrl", "shotTimelineGridUpdatedAt", "shotTimelinePlanJson", "shotTimelineUpdatedAt", "soundDesignSpec", "startFrameDescription", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timeOfDay", "timelineStart", "transitionType", "updatedAt", "videoDuration", "videoModel", "videoUrl") SELECT "action", "actionSemantic", "aiVideoUrl", "audioPrompt", "audioUrl", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "depthOfField", "dialogue", "durationLocked", "editingBuffer", "emotion", "episodeId", "errorMessage", "evidenceNote", "evidenceRefs", "focalLength", "fxConfig", "id", "imageData", "imageGenModel", "imagePrompt", "imageUrl", "itemsOnScreen", "keyframes", "motionPrompt", "narration", "negativePrompt", "order", "promptConstraints", "rawGenerationDuration", "rhythmTag", "sceneId", "selectedAiVideoGenerationId", "selectedImageGenerationId", "selectedVideoGenerationId", "seriesItemId", "sfxConfig", "shotReason", "shotSpecJson", "shotTimeline", "shotTimelineGridImageUrl", "shotTimelineGridUpdatedAt", "shotTimelinePlanJson", "shotTimelineUpdatedAt", "soundDesignSpec", "startFrameDescription", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timeOfDay", "timelineStart", "transitionType", "updatedAt", "videoDuration", "videoModel", "videoUrl" FROM "Panel";
DROP TABLE "Panel";
ALTER TABLE "new_Panel" RENAME TO "Panel";
CREATE INDEX "Panel_episodeId_order_idx" ON "Panel"("episodeId", "order");
CREATE INDEX "Panel_sceneId_idx" ON "Panel"("sceneId");
CREATE INDEX "Panel_seriesItemId_idx" ON "Panel"("seriesItemId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

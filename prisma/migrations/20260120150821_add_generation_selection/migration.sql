-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_GenerationHistory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "panelId" TEXT NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "generationType" TEXT NOT NULL DEFAULT 'image',
    "imageUrl" TEXT,
    "imageData" BLOB,
    "similarityScore" REAL,
    "videoUrl" TEXT,
    "aiVideoUrl" TEXT,
    "videoDuration" REAL,
    "videoModel" TEXT,
    "status" TEXT NOT NULL,
    "errorMessage" TEXT,
    "prompt" TEXT,
    "metadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GenerationHistory_panelId_fkey" FOREIGN KEY ("panelId") REFERENCES "Panel" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_GenerationHistory" ("attemptNumber", "createdAt", "errorMessage", "id", "imageData", "imageUrl", "panelId", "similarityScore", "status", "generationType") SELECT "attemptNumber", "createdAt", "errorMessage", "id", "imageData", "imageUrl", "panelId", "similarityScore", "status", 'image' FROM "GenerationHistory";
DROP TABLE "GenerationHistory";
ALTER TABLE "new_GenerationHistory" RENAME TO "GenerationHistory";
CREATE INDEX "GenerationHistory_panelId_attemptNumber_idx" ON "GenerationHistory"("panelId", "attemptNumber");
CREATE INDEX "GenerationHistory_panelId_generationType_idx" ON "GenerationHistory"("panelId", "generationType");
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
    "timeOfDay" TEXT,
    "focalLength" TEXT,
    "depthOfField" TEXT,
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
    "soundDesignSpec" TEXT,
    "keyframes" TEXT,
    "motionPrompt" TEXT,
    "negativePrompt" TEXT,
    "shotSpecJson" TEXT,
    "videoModel" TEXT,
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
INSERT INTO "new_Panel" ("action", "actionSemantic", "aiVideoUrl", "audioPrompt", "audioUrl", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "depthOfField", "dialogue", "durationLocked", "editingBuffer", "emotion", "episodeId", "errorMessage", "evidenceNote", "evidenceRefs", "focalLength", "fxConfig", "id", "imageData", "imagePrompt", "imageUrl", "keyframes", "motionPrompt", "narration", "negativePrompt", "order", "promptConstraints", "rawGenerationDuration", "rhythmTag", "sceneId", "seriesItemId", "sfxConfig", "shotReason", "shotSpecJson", "shotTimeline", "shotTimelineGridImageUrl", "shotTimelineGridUpdatedAt", "shotTimelinePlanJson", "shotTimelineUpdatedAt", "soundDesignSpec", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timeOfDay", "timelineStart", "transitionType", "updatedAt", "videoDuration", "videoModel", "videoUrl") SELECT "action", "actionSemantic", "aiVideoUrl", "audioPrompt", "audioUrl", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "depthOfField", "dialogue", "durationLocked", "editingBuffer", "emotion", "episodeId", "errorMessage", "evidenceNote", "evidenceRefs", "focalLength", "fxConfig", "id", "imageData", "imagePrompt", "imageUrl", "keyframes", "motionPrompt", "narration", "negativePrompt", "order", "promptConstraints", "rawGenerationDuration", "rhythmTag", "sceneId", "seriesItemId", "sfxConfig", "shotReason", "shotSpecJson", "shotTimeline", "shotTimelineGridImageUrl", "shotTimelineGridUpdatedAt", "shotTimelinePlanJson", "shotTimelineUpdatedAt", "soundDesignSpec", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timeOfDay", "timelineStart", "transitionType", "updatedAt", "videoDuration", "videoModel", "videoUrl" FROM "Panel";
DROP TABLE "Panel";
ALTER TABLE "new_Panel" RENAME TO "Panel";
CREATE INDEX "Panel_episodeId_order_idx" ON "Panel"("episodeId", "order");
CREATE INDEX "Panel_sceneId_idx" ON "Panel"("sceneId");
CREATE INDEX "Panel_seriesItemId_idx" ON "Panel"("seriesItemId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- Data migration: Create GenerationHistory records for existing panels
-- For panels with imageUrl, create an image generation record and set it as selected
INSERT INTO "GenerationHistory" ("id", "panelId", "attemptNumber", "generationType", "imageUrl", "imageData", "status", "createdAt")
SELECT 
    lower(hex(randomblob(16))) || '-' || lower(hex(randomblob(4))) || '-4' || substr(lower(hex(randomblob(3))), 2) || '-' || substr('89ab', abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(3))), 2) || '-' || lower(hex(randomblob(6))),
    "id",
    1,
    'image',
    "imageUrl",
    "imageData",
    'SUCCESS',
    COALESCE("updatedAt", "createdAt")
FROM "Panel"
WHERE "imageUrl" IS NOT NULL
AND NOT EXISTS (
    SELECT 1 FROM "GenerationHistory" 
    WHERE "GenerationHistory"."panelId" = "Panel"."id" 
    AND "GenerationHistory"."generationType" = 'image'
);

-- Update Panel to set selectedImageGenerationId for panels with imageUrl
UPDATE "Panel"
SET "selectedImageGenerationId" = (
    SELECT "id" FROM "GenerationHistory"
    WHERE "GenerationHistory"."panelId" = "Panel"."id"
    AND "GenerationHistory"."generationType" = 'image'
    AND "GenerationHistory"."imageUrl" = "Panel"."imageUrl"
    ORDER BY "GenerationHistory"."createdAt" DESC
    LIMIT 1
)
WHERE "imageUrl" IS NOT NULL
AND "selectedImageGenerationId" IS NULL;

-- For panels with videoUrl, create a video generation record and set it as selected
INSERT INTO "GenerationHistory" ("id", "panelId", "attemptNumber", "generationType", "videoUrl", "videoDuration", "videoModel", "status", "createdAt")
SELECT 
    lower(hex(randomblob(16))) || '-' || lower(hex(randomblob(4))) || '-4' || substr(lower(hex(randomblob(3))), 2) || '-' || substr('89ab', abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(3))), 2) || '-' || lower(hex(randomblob(6))),
    "id",
    1,
    'video',
    "videoUrl",
    "videoDuration",
    "videoModel",
    'SUCCESS',
    COALESCE("updatedAt", "createdAt")
FROM "Panel"
WHERE "videoUrl" IS NOT NULL
AND NOT EXISTS (
    SELECT 1 FROM "GenerationHistory" 
    WHERE "GenerationHistory"."panelId" = "Panel"."id" 
    AND "GenerationHistory"."generationType" = 'video'
);

-- Update Panel to set selectedVideoGenerationId for panels with videoUrl
UPDATE "Panel"
SET "selectedVideoGenerationId" = (
    SELECT "id" FROM "GenerationHistory"
    WHERE "GenerationHistory"."panelId" = "Panel"."id"
    AND "GenerationHistory"."generationType" = 'video'
    AND "GenerationHistory"."videoUrl" = "Panel"."videoUrl"
    ORDER BY "GenerationHistory"."createdAt" DESC
    LIMIT 1
)
WHERE "videoUrl" IS NOT NULL
AND "selectedVideoGenerationId" IS NULL;

-- For panels with aiVideoUrl, create an aiVideo generation record and set it as selected
INSERT INTO "GenerationHistory" ("id", "panelId", "attemptNumber", "generationType", "aiVideoUrl", "videoDuration", "videoModel", "status", "createdAt")
SELECT 
    lower(hex(randomblob(16))) || '-' || lower(hex(randomblob(4))) || '-4' || substr(lower(hex(randomblob(3))), 2) || '-' || substr('89ab', abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(3))), 2) || '-' || lower(hex(randomblob(6))),
    "id",
    1,
    'aiVideo',
    "aiVideoUrl",
    "videoDuration",
    "videoModel",
    'SUCCESS',
    COALESCE("updatedAt", "createdAt")
FROM "Panel"
WHERE "aiVideoUrl" IS NOT NULL
AND NOT EXISTS (
    SELECT 1 FROM "GenerationHistory" 
    WHERE "GenerationHistory"."panelId" = "Panel"."id" 
    AND "GenerationHistory"."generationType" = 'aiVideo'
);

-- Update Panel to set selectedAiVideoGenerationId for panels with aiVideoUrl
UPDATE "Panel"
SET "selectedAiVideoGenerationId" = (
    SELECT "id" FROM "GenerationHistory"
    WHERE "GenerationHistory"."panelId" = "Panel"."id"
    AND "GenerationHistory"."generationType" = 'aiVideo'
    AND "GenerationHistory"."aiVideoUrl" = "Panel"."aiVideoUrl"
    ORDER BY "GenerationHistory"."createdAt" DESC
    LIMIT 1
)
WHERE "aiVideoUrl" IS NOT NULL
AND "selectedAiVideoGenerationId" IS NULL;

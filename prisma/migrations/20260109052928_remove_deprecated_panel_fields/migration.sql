/*
  Warnings:

  - You are about to drop the column `bgmMood` on the `Panel` table. All the data in the column will be lost.
  - You are about to drop the column `sfxType` on the `Panel` table. All the data in the column will be lost.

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
INSERT INTO "new_Panel" ("action", "actionSemantic", "aiVideoUrl", "audioPrompt", "audioUrl", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "dialogue", "durationLocked", "emotion", "episodeId", "errorMessage", "evidenceNote", "evidenceRefs", "fxConfig", "id", "imageData", "imagePrompt", "imageUrl", "keyframes", "motionPrompt", "narration", "negativePrompt", "order", "promptConstraints", "rhythmTag", "sceneId", "sfxConfig", "shotReason", "shotSpecJson", "soundDesignSpec", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timelineStart", "transitionType", "updatedAt", "videoDuration", "videoModel", "videoUrl") SELECT "action", "actionSemantic", "aiVideoUrl", "audioPrompt", "audioUrl", "cameraAngle", "cameraMotion", "cameraType", "characterConstraints", "charactersOnScreen", "createdAt", "dialogue", "durationLocked", "emotion", "episodeId", "errorMessage", "evidenceNote", "evidenceRefs", "fxConfig", "id", "imageData", "imagePrompt", "imageUrl", "keyframes", "motionPrompt", "narration", "negativePrompt", "order", "promptConstraints", "rhythmTag", "sceneId", "sfxConfig", "shotReason", "shotSpecJson", "soundDesignSpec", "status", "subtitleInTime", "subtitleOutTime", "targetVideoDuration", "timelineStart", "transitionType", "updatedAt", "videoDuration", "videoModel", "videoUrl" FROM "Panel";
DROP TABLE "Panel";
ALTER TABLE "new_Panel" RENAME TO "Panel";
CREATE INDEX "Panel_episodeId_order_idx" ON "Panel"("episodeId", "order");
CREATE INDEX "Panel_sceneId_idx" ON "Panel"("sceneId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

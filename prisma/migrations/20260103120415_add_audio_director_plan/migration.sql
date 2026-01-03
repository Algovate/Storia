-- CreateTable
CREATE TABLE "Project" (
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
    "videoGenerationConfig" TEXT,
    "highFidelityMode" BOOLEAN NOT NULL DEFAULT false,
    "imageResolution" TEXT NOT NULL DEFAULT '1K',
    "imageGenModel" TEXT NOT NULL DEFAULT 'gemini',
    "targetDuration" INTEGER DEFAULT 180,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Story" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "rawText" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Story_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Scene" (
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
    CONSTRAINT "Scene_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SceneReferenceImage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sceneId" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "thumbnailUrl" TEXT,
    "imageData" BLOB,
    "isConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SceneReferenceImage_sceneId_fkey" FOREIGN KEY ("sceneId") REFERENCES "Scene" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Character" (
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
    CONSTRAINT "Character_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ReferenceImage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "thumbnailUrl" TEXT,
    "imageData" BLOB,
    "isConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReferenceImage_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Panel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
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
    CONSTRAINT "Panel_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Panel_sceneId_fkey" FOREIGN KEY ("sceneId") REFERENCES "Scene" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GenerationHistory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "panelId" TEXT NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "imageUrl" TEXT,
    "imageData" BLOB,
    "similarityScore" REAL,
    "status" TEXT NOT NULL,
    "errorMessage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GenerationHistory_panelId_fkey" FOREIGN KEY ("panelId") REFERENCES "Panel" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AsyncTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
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
    CONSTRAINT "AsyncTask_panelId_fkey" FOREIGN KEY ("panelId") REFERENCES "Panel" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Story_projectId_key" ON "Story"("projectId");

-- CreateIndex
CREATE INDEX "Scene_storyId_order_idx" ON "Scene"("storyId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "SceneReferenceImage_sceneId_key" ON "SceneReferenceImage"("sceneId");

-- CreateIndex
CREATE INDEX "Character_projectId_idx" ON "Character"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "ReferenceImage_characterId_key" ON "ReferenceImage"("characterId");

-- CreateIndex
CREATE INDEX "Panel_projectId_order_idx" ON "Panel"("projectId", "order");

-- CreateIndex
CREATE INDEX "Panel_sceneId_idx" ON "Panel"("sceneId");

-- CreateIndex
CREATE INDEX "GenerationHistory_panelId_attemptNumber_idx" ON "GenerationHistory"("panelId", "attemptNumber");

-- CreateIndex
CREATE INDEX "AsyncTask_projectId_idx" ON "AsyncTask"("projectId");

-- CreateIndex
CREATE INDEX "AsyncTask_panelId_idx" ON "AsyncTask"("panelId");

-- CreateIndex
CREATE INDEX "AsyncTask_status_idx" ON "AsyncTask"("status");

-- CreateIndex
CREATE INDEX "AsyncTask_type_status_idx" ON "AsyncTask"("type", "status");

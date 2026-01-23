-- CreateTable
CREATE TABLE "ImageArtifactHistory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "artifactType" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "thumbnailUrl" TEXT,
    "imageData" BLOB,
    "prompt" TEXT,
    "model" TEXT,
    "metadata" TEXT,
    "episodeId" TEXT,
    "seriesId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "batchId" TEXT,
    "generationIndex" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "VideoArtifactHistory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "artifactType" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL,
    "videoUrl" TEXT,
    "aiVideoUrl" TEXT,
    "thumbnailUrl" TEXT,
    "prompt" TEXT,
    "model" TEXT,
    "duration" REAL,
    "metadata" TEXT,
    "episodeId" TEXT,
    "panelId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "batchId" TEXT,
    "generationIndex" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "ImageArtifactHistory_artifactType_resourceId_idx" ON "ImageArtifactHistory"("artifactType", "resourceId");

-- CreateIndex
CREATE INDEX "ImageArtifactHistory_resourceType_resourceId_idx" ON "ImageArtifactHistory"("resourceType", "resourceId");

-- CreateIndex
CREATE INDEX "ImageArtifactHistory_episodeId_idx" ON "ImageArtifactHistory"("episodeId");

-- CreateIndex
CREATE INDEX "ImageArtifactHistory_seriesId_idx" ON "ImageArtifactHistory"("seriesId");

-- CreateIndex
CREATE INDEX "ImageArtifactHistory_createdAt_idx" ON "ImageArtifactHistory"("createdAt");

-- CreateIndex
CREATE INDEX "ImageArtifactHistory_isActive_artifactType_resourceId_idx" ON "ImageArtifactHistory"("isActive", "artifactType", "resourceId");

-- CreateIndex
CREATE INDEX "ImageArtifactHistory_batchId_idx" ON "ImageArtifactHistory"("batchId");

-- CreateIndex
CREATE INDEX "ImageArtifactHistory_isFavorite_artifactType_resourceId_idx" ON "ImageArtifactHistory"("isFavorite", "artifactType", "resourceId");

-- CreateIndex
CREATE INDEX "VideoArtifactHistory_artifactType_resourceId_idx" ON "VideoArtifactHistory"("artifactType", "resourceId");

-- CreateIndex
CREATE INDEX "VideoArtifactHistory_resourceType_resourceId_idx" ON "VideoArtifactHistory"("resourceType", "resourceId");

-- CreateIndex
CREATE INDEX "VideoArtifactHistory_episodeId_idx" ON "VideoArtifactHistory"("episodeId");

-- CreateIndex
CREATE INDEX "VideoArtifactHistory_panelId_idx" ON "VideoArtifactHistory"("panelId");

-- CreateIndex
CREATE INDEX "VideoArtifactHistory_createdAt_idx" ON "VideoArtifactHistory"("createdAt");

-- CreateIndex
CREATE INDEX "VideoArtifactHistory_isActive_artifactType_resourceId_idx" ON "VideoArtifactHistory"("isActive", "artifactType", "resourceId");

-- CreateIndex
CREATE INDEX "VideoArtifactHistory_batchId_idx" ON "VideoArtifactHistory"("batchId");

-- CreateIndex
CREATE INDEX "VideoArtifactHistory_isFavorite_artifactType_resourceId_idx" ON "VideoArtifactHistory"("isFavorite", "artifactType", "resourceId");

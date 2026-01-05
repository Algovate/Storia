-- AlterTable
ALTER TABLE "Character" ADD COLUMN "lastSyncDirection" TEXT;
ALTER TABLE "Character" ADD COLUMN "lastSyncedAt" DATETIME;

-- AlterTable
ALTER TABLE "Project" ADD COLUMN "arcName" TEXT;
ALTER TABLE "Project" ADD COLUMN "seasonNumber" INTEGER;

-- AlterTable
ALTER TABLE "Scene" ADD COLUMN "lastSyncDirection" TEXT;
ALTER TABLE "Scene" ADD COLUMN "lastSyncedAt" DATETIME;

-- CreateTable
CREATE TABLE "SeriesStoryTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seriesId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "structure" TEXT,
    "requiredCharacters" TEXT,
    "forbiddenElements" TEXT,
    "toneGuidance" TEXT,
    "lengthGuidance" TEXT,
    "genre" TEXT,
    "examplePrompt" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SeriesStoryTemplate_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PlotThread" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seriesId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "threadType" TEXT NOT NULL DEFAULT 'main',
    "status" TEXT NOT NULL DEFAULT 'setup',
    "priority" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PlotThread_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PlotThreadEpisode" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "plotThreadId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "touchType" TEXT NOT NULL,
    "significance" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlotThreadEpisode_plotThreadId_fkey" FOREIGN KEY ("plotThreadId") REFERENCES "PlotThread" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CharacterStateSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "episodeOrder" INTEGER NOT NULL,
    "knowledgeState" TEXT,
    "relationships" TEXT,
    "emotionalState" TEXT,
    "physicalState" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "SeriesStoryTemplate_seriesId_idx" ON "SeriesStoryTemplate"("seriesId");

-- CreateIndex
CREATE INDEX "PlotThread_seriesId_idx" ON "PlotThread"("seriesId");

-- CreateIndex
CREATE INDEX "PlotThread_status_idx" ON "PlotThread"("status");

-- CreateIndex
CREATE INDEX "PlotThreadEpisode_projectId_idx" ON "PlotThreadEpisode"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "PlotThreadEpisode_plotThreadId_projectId_key" ON "PlotThreadEpisode"("plotThreadId", "projectId");

-- CreateIndex
CREATE INDEX "CharacterStateSnapshot_projectId_idx" ON "CharacterStateSnapshot"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterStateSnapshot_characterId_projectId_key" ON "CharacterStateSnapshot"("characterId", "projectId");

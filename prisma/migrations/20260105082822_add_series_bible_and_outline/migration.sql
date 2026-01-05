-- CreateTable
CREATE TABLE "SeriesBible" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seriesId" TEXT NOT NULL,
    "worldSetting" TEXT,
    "timePeriod" TEXT,
    "geography" TEXT,
    "socialRules" TEXT,
    "magicSystem" TEXT,
    "centralTheme" TEXT,
    "thematicMotifs" TEXT,
    "narrativeRules" TEXT,
    "toneSpectrum" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SeriesBible_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SeriesOutline" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seriesId" TEXT NOT NULL,
    "logline" TEXT NOT NULL,
    "genre" TEXT,
    "targetLength" INTEGER,
    "rawOutline" TEXT,
    "parsedArcs" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SeriesOutline_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EpisodeBrief" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seriesId" TEXT NOT NULL,
    "outlineId" TEXT NOT NULL,
    "projectId" TEXT,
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

-- CreateTable
CREATE TABLE "UsedElement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seriesId" TEXT NOT NULL,
    "elementType" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "firstUsedIn" TEXT NOT NULL,
    "usageCount" INTEGER NOT NULL DEFAULT 1,
    "variations" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "UsedElement_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TimelineEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seriesId" TEXT NOT NULL,
    "projectId" TEXT,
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

-- CreateIndex
CREATE UNIQUE INDEX "SeriesBible_seriesId_key" ON "SeriesBible"("seriesId");

-- CreateIndex
CREATE UNIQUE INDEX "SeriesOutline_seriesId_key" ON "SeriesOutline"("seriesId");

-- CreateIndex
CREATE INDEX "EpisodeBrief_seriesId_episodeNumber_idx" ON "EpisodeBrief"("seriesId", "episodeNumber");

-- CreateIndex
CREATE INDEX "EpisodeBrief_outlineId_idx" ON "EpisodeBrief"("outlineId");

-- CreateIndex
CREATE INDEX "UsedElement_seriesId_elementType_idx" ON "UsedElement"("seriesId", "elementType");

-- CreateIndex
CREATE INDEX "TimelineEvent_seriesId_sortOrder_idx" ON "TimelineEvent"("seriesId", "sortOrder");

-- CreateIndex
CREATE INDEX "TimelineEvent_projectId_idx" ON "TimelineEvent"("projectId");

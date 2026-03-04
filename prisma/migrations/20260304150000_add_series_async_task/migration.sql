-- CreateTable
CREATE TABLE "SeriesAsyncTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "seriesId" TEXT NOT NULL,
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
    CONSTRAINT "SeriesAsyncTask_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "SeriesAsyncTask_seriesId_idx" ON "SeriesAsyncTask"("seriesId");

-- CreateIndex
CREATE INDEX "SeriesAsyncTask_status_idx" ON "SeriesAsyncTask"("status");

-- CreateIndex
CREATE INDEX "SeriesAsyncTask_type_status_idx" ON "SeriesAsyncTask"("type", "status");

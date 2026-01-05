-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AsyncTask" (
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
    CONSTRAINT "AsyncTask_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AsyncTask_panelId_fkey" FOREIGN KEY ("panelId") REFERENCES "Panel" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_AsyncTask" ("createdAt", "error", "externalId", "id", "metadata", "model", "panelId", "progress", "projectId", "resultUrl", "status", "type", "updatedAt") SELECT "createdAt", "error", "externalId", "id", "metadata", "model", "panelId", "progress", "projectId", "resultUrl", "status", "type", "updatedAt" FROM "AsyncTask";
DROP TABLE "AsyncTask";
ALTER TABLE "new_AsyncTask" RENAME TO "AsyncTask";
CREATE INDEX "AsyncTask_projectId_idx" ON "AsyncTask"("projectId");
CREATE INDEX "AsyncTask_panelId_idx" ON "AsyncTask"("panelId");
CREATE INDEX "AsyncTask_status_idx" ON "AsyncTask"("status");
CREATE INDEX "AsyncTask_type_status_idx" ON "AsyncTask"("type", "status");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

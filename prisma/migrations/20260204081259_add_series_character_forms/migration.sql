-- CreateTable
CREATE TABLE "series_character_forms" (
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
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "series_character_forms_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "SeriesCharacter" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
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
    "imageUrl" TEXT,
    "thumbnailUrl" TEXT,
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
INSERT INTO "new_SeriesCharacter" ("ageRange", "appearance", "background", "clothing", "colors", "createdAt", "description", "gender", "id", "imageData", "imageUrl", "isConfirmed", "name", "personality", "profession", "seriesId", "storyRole", "thumbnailUrl", "updatedAt", "voiceConfig") SELECT "ageRange", "appearance", "background", "clothing", "colors", "createdAt", "description", "gender", "id", "imageData", "imageUrl", "isConfirmed", "name", "personality", "profession", "seriesId", "storyRole", "thumbnailUrl", "updatedAt", "voiceConfig" FROM "SeriesCharacter";
DROP TABLE "SeriesCharacter";
ALTER TABLE "new_SeriesCharacter" RENAME TO "SeriesCharacter";
CREATE UNIQUE INDEX "SeriesCharacter_defaultFormId_key" ON "SeriesCharacter"("defaultFormId");
CREATE INDEX "SeriesCharacter_seriesId_idx" ON "SeriesCharacter"("seriesId");
CREATE INDEX "SeriesCharacter_defaultFormId_idx" ON "SeriesCharacter"("defaultFormId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "series_character_forms_characterId_idx" ON "series_character_forms"("characterId");

-- CreateIndex
CREATE UNIQUE INDEX "series_character_forms_characterId_name_key" ON "series_character_forms"("characterId", "name");

-- CreateTable
CREATE TABLE "CharacterForm" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "appearance" TEXT NOT NULL,
    "clothing" TEXT NOT NULL,
    "colors" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CharacterForm_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CharacterFormReferenceImage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterFormId" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "thumbnailUrl" TEXT,
    "imageData" BLOB,
    "imageType" TEXT NOT NULL DEFAULT 'sheet',
    "isConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CharacterFormReferenceImage_characterFormId_fkey" FOREIGN KEY ("characterFormId") REFERENCES "CharacterForm" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "CharacterForm_characterId_idx" ON "CharacterForm"("characterId");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterForm_characterId_name_key" ON "CharacterForm"("characterId", "name");

-- CreateIndex
CREATE INDEX "CharacterFormReferenceImage_characterFormId_idx" ON "CharacterFormReferenceImage"("characterFormId");

-- Data Migration: Create default forms for existing characters
-- For each existing character, create a default form using their current appearance/clothing/colors
INSERT INTO "CharacterForm" (
    "id",
    "characterId",
    "name",
    "description",
    "appearance",
    "clothing",
    "colors",
    "isDefault",
    "order",
    "createdAt",
    "updatedAt"
)
SELECT
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2) || '-' || substr('89ab', abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))) as id,
    "id" as "characterId",
    'default' as "name",
    'Default form (migrated from existing character data)' as "description",
    "appearance",
    "clothing",
    "colors",
    true as "isDefault",
    0 as "order",
    "createdAt",
    "updatedAt"
FROM "Character";

-- Data Migration: Migrate existing ReferenceImage to CharacterFormReferenceImage
-- Link each existing reference image to the default form of its character
INSERT INTO "CharacterFormReferenceImage" (
    "id",
    "characterFormId",
    "imageUrl",
    "thumbnailUrl",
    "imageData",
    "imageType",
    "isConfirmed",
    "createdAt"
)
SELECT
    lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2) || '-' || substr('89ab', abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))) as id,
    cf."id" as "characterFormId",
    ri."imageUrl",
    ri."thumbnailUrl",
    ri."imageData",
    ri."imageType",
    ri."isConfirmed",
    ri."createdAt"
FROM "ReferenceImage" ri
INNER JOIN "Character" c ON ri."characterId" = c."id"
INNER JOIN "CharacterForm" cf ON cf."characterId" = c."id" AND cf."isDefault" = true;

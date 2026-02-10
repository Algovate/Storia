-- AlterTable
ALTER TABLE "EpisodeBrief" ADD COLUMN "arcId" TEXT;
ALTER TABLE "EpisodeBrief" ADD COLUMN "sourceChapterIds" TEXT;
ALTER TABLE "EpisodeBrief" ADD COLUMN "sourceTextRange" TEXT;

-- AlterTable
ALTER TABLE "SeriesOutline" ADD COLUMN "parsedChapters" TEXT;
ALTER TABLE "SeriesOutline" ADD COLUMN "sourceMaterialId" TEXT;

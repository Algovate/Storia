-- AlterTable
ALTER TABLE "Shot" ADD COLUMN "cameraAngle" TEXT;
ALTER TABLE "Shot" ADD COLUMN "cameraType" TEXT;
ALTER TABLE "Shot" ADD COLUMN "characterConstraints" TEXT;
ALTER TABLE "Shot" ADD COLUMN "dialogueSpeakerName" TEXT;
ALTER TABLE "Shot" ADD COLUMN "estimatedDuration" REAL;
ALTER TABLE "Shot" ADD COLUMN "evidenceRefs" TEXT;
ALTER TABLE "Shot" ADD COLUMN "itemsOnScreen" TEXT;
ALTER TABLE "Shot" ADD COLUMN "startFrameDescription" TEXT;

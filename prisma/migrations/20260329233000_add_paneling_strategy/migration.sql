ALTER TABLE "Episode" ADD COLUMN "panelingStrategy" TEXT NOT NULL DEFAULT 'shot_based';
ALTER TABLE "Series" ADD COLUMN "panelingStrategy" TEXT DEFAULT 'shot_based';

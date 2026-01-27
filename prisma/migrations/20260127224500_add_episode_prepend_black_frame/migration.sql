-- Add prependBlackFrame field to Episode model
-- Default: true (Sora compatibility - prepend black frame at C00 in timeline grids)
ALTER TABLE "Episode" ADD COLUMN "prependBlackFrame" BOOLEAN NOT NULL DEFAULT true;

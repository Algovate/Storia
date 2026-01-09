-- Add sandiao mode flag for long-strip comedy format
ALTER TABLE "Episode" ADD COLUMN "sandiaoMode" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Series" ADD COLUMN "sandiaoMode" BOOLEAN NOT NULL DEFAULT false;

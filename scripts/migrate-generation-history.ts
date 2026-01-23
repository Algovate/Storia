/**
 * Migration Script: GenerationHistory -> ImageArtifactHistory & VideoArtifactHistory
 * 
 * This script migrates existing GenerationHistory records to the new artifact history system.
 * Run this once after deploying the new artifact management system.
 * 
 * Usage:
 *   npx tsx scripts/migrate-generation-history.ts
 */

import prisma from "../src/lib/infra/db";
import { ImageArtifactService } from "../src/lib/episode/services/imageArtifactService";
import { VideoArtifactService } from "../src/lib/episode/services/videoArtifactService";
import { logger } from "../src/lib/infra/logger";

async function migrateGenerationHistory() {
    console.log("[Migration] Starting GenerationHistory -> ArtifactHistory migration...");

    try {
        // Get all generation history records
        const generations = await prisma.generationHistory.findMany({
            include: {
                panel: {
                    select: {
                        episodeId: true,
                        episode: {
                            select: {
                                seriesId: true,
                            },
                        },
                    },
                },
            },
            orderBy: {
                createdAt: "asc",
            },
        });

        console.log(`[Migration] Found ${generations.length} generation history records to migrate`);

        let imageCount = 0;
        let videoCount = 0;
        let skippedCount = 0;
        let errorCount = 0;

        for (const gen of generations) {
            try {
                if (gen.generationType === "image" && gen.imageUrl) {
                    // Migrate image generation
                    await ImageArtifactService.saveImageArtifact({
                        artifactType: "PANEL_IMAGE",
                        resourceId: gen.panelId,
                        resourceType: "panel",
                        imageUrl: gen.imageUrl,
                        thumbnailUrl: null,
                        imageData: gen.imageData ? Buffer.from(gen.imageData) : null,
                        prompt: gen.prompt || null,
                        model: null, // GenerationHistory doesn't store model
                        metadata: gen.metadata
                            ? {
                                  migrated: true,
                                  originalId: gen.id,
                                  attemptNumber: gen.attemptNumber,
                                  similarityScore: gen.similarityScore != null ? gen.similarityScore : undefined,
                                  status: gen.status,
                              }
                            : {
                                  migrated: true,
                                  originalId: gen.id,
                                  attemptNumber: gen.attemptNumber,
                                  status: gen.status,
                              },
                        episodeId: gen.panel.episodeId,
                        seriesId: gen.panel.episode?.seriesId || null,
                        batchId: null, // No batch info in old system
                        generationIndex: gen.attemptNumber,
                        setActive: gen.panel.selectedImageGenerationId === gen.id,
                    });
                    imageCount++;
                } else if (
                    (gen.generationType === "video" || gen.generationType === "aiVideo") &&
                    (gen.videoUrl || gen.aiVideoUrl)
                ) {
                    // Migrate video generation
                    await VideoArtifactService.saveVideoArtifact({
                        artifactType: gen.generationType === "aiVideo" ? "AI_VIDEO" : "VIDEO",
                        resourceId: gen.panelId,
                        resourceType: "panel",
                        videoUrl: gen.videoUrl || null,
                        aiVideoUrl: gen.aiVideoUrl || null,
                        thumbnailUrl: null,
                        prompt: gen.prompt || null,
                        model: gen.videoModel || null,
                        duration: gen.videoDuration || null,
                        metadata: gen.metadata
                            ? {
                                  migrated: true,
                                  originalId: gen.id,
                                  attemptNumber: gen.attemptNumber,
                                  status: gen.status,
                              }
                            : {
                                  migrated: true,
                                  originalId: gen.id,
                                  attemptNumber: gen.attemptNumber,
                                  status: gen.status,
                              },
                        episodeId: gen.panel.episodeId,
                        panelId: gen.panelId,
                        batchId: null, // No batch info in old system
                        generationIndex: gen.attemptNumber,
                        setActive:
                            gen.panel.selectedVideoGenerationId === gen.id ||
                            gen.panel.selectedAiVideoGenerationId === gen.id,
                    });
                    videoCount++;
                } else {
                    skippedCount++;
                    console.log(
                        `[Migration] Skipping generation ${gen.id}: no valid media URL (type: ${gen.generationType}, status: ${gen.status})`
                    );
                }
            } catch (error) {
                errorCount++;
                console.error(`[Migration] Error migrating generation ${gen.id}:`, error);
            }
        }

        console.log("\n[Migration] Migration complete!");
        console.log(`  - Image artifacts migrated: ${imageCount}`);
        console.log(`  - Video artifacts migrated: ${videoCount}`);
        console.log(`  - Skipped: ${skippedCount}`);
        console.log(`  - Errors: ${errorCount}`);
        console.log(`  - Total processed: ${generations.length}`);

        logger.info(
            `[Migration] GenerationHistory migration completed: ${imageCount} images, ${videoCount} videos, ${skippedCount} skipped, ${errorCount} errors`
        );
    } catch (error) {
        console.error("[Migration] Fatal error during migration:", error);
        logger.error("[Migration] Fatal error during migration:", error);
        throw error;
    }
}

// Run migration
migrateGenerationHistory()
    .then(() => {
        console.log("[Migration] Migration script completed successfully");
        process.exit(0);
    })
    .catch((error) => {
        console.error("[Migration] Migration script failed:", error);
        process.exit(1);
    });

/**
 * Generation Service (DEPRECATED)
 * 
 * This service is deprecated. All new code should use:
 * - ImageArtifactService for image artifacts
 * - VideoArtifactService for video artifacts
 * 
 * This file is kept for backward compatibility only.
 * The createImageGeneration and createVideoGeneration methods have been removed.
 * Only read-only methods remain for compatibility with existing code.
 */

import prisma from "@/lib/infra/db";
import { logger } from "@/lib/infra/logger";

export type GenerationType = "image" | "video" | "aiVideo";

/**
 * Get the selected media URL for a panel
 * 
 * @deprecated Use ImageArtifactService or VideoArtifactService instead
 */
export class GenerationService {
    /**
     * Get the selected media URL for a panel
     * 
     * @deprecated This method still works but uses the old GenerationHistory system.
     * New code should query ArtifactHistory directly.
     */
    static async getSelectedMediaUrl(
        panelId: string,
        type: GenerationType
    ): Promise<string | null> {
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: {
                selectedImageGeneration: type === "image",
                selectedVideoGeneration: type === "video",
                selectedAiVideoGeneration: type === "aiVideo",
            },
        });

        if (!panel) {
            return null;
        }

        if (type === "image") {
            return panel.selectedImageGeneration?.imageUrl || panel.imageUrl || null;
        } else if (type === "video") {
            return panel.selectedVideoGeneration?.videoUrl || panel.videoUrl || null;
        } else if (type === "aiVideo") {
            return panel.selectedAiVideoGeneration?.aiVideoUrl || panel.aiVideoUrl || null;
        }

        return null;
    }

    /**
     * Select a generation to use for a panel
     * 
     * @deprecated Use ImageArtifactService.setActiveImageArtifact or VideoArtifactService.setActiveVideoArtifact instead
     */
    static async selectGeneration(
        panelId: string,
        generationId: string,
        type: GenerationType
    ): Promise<void> {
        // This method is deprecated - use ArtifactHistory system instead
        // Keeping for backward compatibility but should not be used in new code
        logger.warn(
            `[GenerationService] selectGeneration is deprecated. Use ArtifactService instead. Panel: ${panelId}, Generation: ${generationId}, Type: ${type}`
        );

        // Try to find in new ArtifactHistory system
        if (type === "image") {
            const artifact = await prisma.imageArtifactHistory.findUnique({
                where: { id: generationId },
                select: {
                    resourceType: true,
                    resourceId: true,
                },
            });

            if (artifact && artifact.resourceId === panelId) {
                const { ImageArtifactService } = await import("./imageArtifactService");
                await ImageArtifactService.setActiveImageArtifact(
                    artifact.resourceType as "character" | "location" | "item" | "panel" | "scene" | "episode" | "series",
                    artifact.resourceId,
                    generationId
                );

                // Update panel
                const imageArtifact = await prisma.imageArtifactHistory.findUnique({
                    where: { id: generationId },
                    select: { imageUrl: true },
                });
                if (imageArtifact) {
                    await prisma.panel.update({
                        where: { id: panelId },
                        data: {
                            selectedImageGenerationId: generationId,
                            imageUrl: imageArtifact.imageUrl,
                        },
                    });
                }
                return;
            }
        } else {
            const artifact = await prisma.videoArtifactHistory.findUnique({
                where: { id: generationId },
                select: {
                    resourceType: true,
                    resourceId: true,
                },
            });

            if (artifact && artifact.resourceId === panelId) {
                const { VideoArtifactService } = await import("./videoArtifactService");
                await VideoArtifactService.setActiveVideoArtifact(
                    artifact.resourceType as "panel" | "episode",
                    artifact.resourceId,
                    generationId
                );

                // Update panel
                const videoArtifact = await prisma.videoArtifactHistory.findUnique({
                    where: { id: generationId },
                    select: {
                        videoUrl: true,
                        aiVideoUrl: true,
                        duration: true,
                        model: true,
                    },
                });
                if (videoArtifact) {
                    const updateData: {
                        selectedVideoGenerationId?: string | null;
                        selectedAiVideoGenerationId?: string | null;
                        videoUrl?: string | null;
                        aiVideoUrl?: string | null;
                        videoDuration?: number | null;
                        videoModel?: string | null;
                    } = {};

                    if (type === "video" && videoArtifact.videoUrl) {
                        updateData.selectedVideoGenerationId = generationId;
                        updateData.videoUrl = videoArtifact.videoUrl;
                        updateData.videoDuration = videoArtifact.duration || null;
                        updateData.videoModel = videoArtifact.model || null;
                    } else if (type === "aiVideo" && videoArtifact.aiVideoUrl) {
                        updateData.selectedAiVideoGenerationId = generationId;
                        updateData.aiVideoUrl = videoArtifact.aiVideoUrl;
                        updateData.videoDuration = videoArtifact.duration || null;
                        updateData.videoModel = videoArtifact.model || null;
                    }

                    await prisma.panel.update({
                        where: { id: panelId },
                        data: updateData,
                    });
                }
                return;
            }
        }

        // Fallback: try old GenerationHistory (for migration period)
        const generation = await prisma.generationHistory.findFirst({
            where: {
                id: generationId,
                panelId,
                generationType: type,
            },
        });

        if (!generation) {
            throw new Error(
                `Generation ${generationId} not found for panel ${panelId} with type ${type}`
            );
        }

        if (generation.status !== "SUCCESS") {
            throw new Error(`Cannot select a generation with status ${generation.status}`);
        }

        // Update panel with selected generation
        const updateData: {
            selectedImageGenerationId?: string | null;
            selectedVideoGenerationId?: string | null;
            selectedAiVideoGenerationId?: string | null;
            imageUrl?: string | null;
            videoUrl?: string | null;
            aiVideoUrl?: string | null;
            videoDuration?: number | null;
            videoModel?: string | null;
        } = {};

        if (type === "image") {
            updateData.selectedImageGenerationId = generationId;
            updateData.imageUrl = generation.imageUrl;
        } else if (type === "video") {
            updateData.selectedVideoGenerationId = generationId;
            updateData.videoUrl = generation.videoUrl;
            updateData.videoDuration = generation.videoDuration;
            updateData.videoModel = generation.videoModel;
        } else if (type === "aiVideo") {
            updateData.selectedAiVideoGenerationId = generationId;
            updateData.aiVideoUrl = generation.aiVideoUrl;
            updateData.videoDuration = generation.videoDuration;
            updateData.videoModel = generation.videoModel;
        }

        await prisma.panel.update({
            where: { id: panelId },
            data: updateData,
        });

        logger.debug(
            `[GenerationService] Selected ${type} generation ${generationId} for panel ${panelId} (DEPRECATED - use ArtifactService)`
        );
    }

    /**
     * Get all generations for a panel, optionally filtered by type
     * 
     * @deprecated Use ImageArtifactService.getImageArtifactHistory or VideoArtifactService.getVideoArtifactHistory instead
     */
    static async getPanelGenerations(
        panelId: string,
        type?: GenerationType
    ): Promise<Array<{
        id: string;
        attemptNumber: number;
        generationType: string;
        imageUrl: string | null;
        videoUrl: string | null;
        aiVideoUrl: string | null;
        videoDuration: number | null;
        videoModel: string | null;
        similarityScore: number | null;
        status: string;
        errorMessage: string | null;
        prompt: string | null;
        metadata: string | null;
        createdAt: Date;
    }>> {
        // This method is deprecated - use ArtifactHistory system instead
        logger.warn(
            `[GenerationService] getPanelGenerations is deprecated. Use ArtifactService instead. Panel: ${panelId}, Type: ${type || "all"}`
        );

        // Try to get from new ArtifactHistory system first
        try {
            const { ImageArtifactService } = await import("./imageArtifactService");
            const { VideoArtifactService } = await import("./videoArtifactService");

            const generations: Array<{
                id: string;
                attemptNumber: number;
                generationType: string;
                imageUrl: string | null;
                videoUrl: string | null;
                aiVideoUrl: string | null;
                videoDuration: number | null;
                videoModel: string | null;
                similarityScore: number | null;
                status: string;
                errorMessage: string | null;
                prompt: string | null;
                metadata: string | null;
                createdAt: Date;
            }> = [];

            if (!type || type === "image") {
                const imageHistory = await ImageArtifactService.getImageArtifactHistory({
                    resourceType: "panel",
                    resourceId: panelId,
                    artifactType: "PANEL_IMAGE",
                    limit: 100,
                });

                for (const artifact of imageHistory.artifacts) {
                    let similarityScore: number | null = null;
                    if (artifact.metadata) {
                        try {
                            const parsed = JSON.parse(artifact.metadata);
                            if (typeof parsed === "object" && parsed !== null && typeof parsed.similarityScore === "number") {
                                similarityScore = parsed.similarityScore;
                            }
                        } catch {
                            // Ignore parse errors
                        }
                    }

                    generations.push({
                        id: artifact.id,
                        attemptNumber: artifact.generationIndex || 1,
                        generationType: "image",
                        imageUrl: artifact.imageUrl,
                        videoUrl: null,
                        aiVideoUrl: null,
                        videoDuration: null,
                        videoModel: null,
                        similarityScore,
                        status: "SUCCESS",
                        errorMessage: null,
                        prompt: artifact.prompt || null,
                        metadata: artifact.metadata || null,
                        createdAt: artifact.createdAt,
                    });
                }
            }

            if (!type || type === "video" || type === "aiVideo") {
                const videoHistory = await VideoArtifactService.getVideoArtifactHistory({
                    resourceType: "panel",
                    resourceId: panelId,
                    artifactType: type === "video" ? "VIDEO" : type === "aiVideo" ? "AI_VIDEO" : undefined,
                    limit: 100,
                });

                for (const artifact of videoHistory.artifacts) {
                    generations.push({
                        id: artifact.id,
                        attemptNumber: artifact.generationIndex || 1,
                        generationType: artifact.artifactType === "AI_VIDEO" ? "aiVideo" : "video",
                        imageUrl: null,
                        videoUrl: artifact.videoUrl || null,
                        aiVideoUrl: artifact.aiVideoUrl || null,
                        videoDuration: artifact.duration || null,
                        videoModel: artifact.model || null,
                        similarityScore: null,
                        status: "SUCCESS",
                        errorMessage: null,
                        prompt: artifact.prompt || null,
                        metadata: artifact.metadata || null,
                        createdAt: artifact.createdAt,
                    });
                }
            }

            generations.sort((a, b) => {
                const dateA = new Date(a.createdAt).getTime();
                const dateB = new Date(b.createdAt).getTime();
                return dateB - dateA;
            });

            return generations;
        } catch (error) {
            logger.warn("[GenerationService] Failed to get from ArtifactHistory, falling back to GenerationHistory:", error);
        }

        // Fallback to old GenerationHistory (for migration period)
        const generations = await prisma.generationHistory.findMany({
            where: {
                panelId,
                ...(type ? { generationType: type } : {}),
            },
            orderBy: {
                createdAt: "desc",
            },
        });

        return generations;
    }

    /**
     * Delete a generation record
     * 
     * @deprecated Use ImageArtifactService.deleteImageArtifact or VideoArtifactService.deleteVideoArtifact instead
     */
    static async deleteGeneration(generationId: string): Promise<void> {
        logger.warn(
            `[GenerationService] deleteGeneration is deprecated. Use ArtifactService instead. Generation: ${generationId}`
        );

        // Try to delete from new ArtifactHistory system first
        const imageArtifact = await prisma.imageArtifactHistory.findUnique({
            where: { id: generationId },
            select: {
                resourceType: true,
                resourceId: true,
            },
        });

        const videoArtifact = await prisma.videoArtifactHistory.findUnique({
            where: { id: generationId },
            select: {
                resourceType: true,
                resourceId: true,
            },
        });

        if (imageArtifact) {
            const { ImageArtifactService } = await import("./imageArtifactService");
            await ImageArtifactService.deleteImageArtifact(
                imageArtifact.resourceType as "character" | "location" | "item" | "panel" | "scene" | "episode" | "series",
                imageArtifact.resourceId,
                generationId
            );
            return;
        }

        if (videoArtifact) {
            const { VideoArtifactService } = await import("./videoArtifactService");
            await VideoArtifactService.deleteVideoArtifact(
                videoArtifact.resourceType as "panel" | "episode",
                videoArtifact.resourceId,
                generationId
            );
            return;
        }

        // Fallback to old GenerationHistory
        const generation = await prisma.generationHistory.findUnique({
            where: { id: generationId },
            include: {
                panel: {
                    select: {
                        id: true,
                        selectedImageGenerationId: true,
                        selectedVideoGenerationId: true,
                        selectedAiVideoGenerationId: true,
                    },
                },
            },
        });

        if (!generation) {
            throw new Error(`Generation ${generationId} not found`);
        }

        const panel = generation.panel;
        const isSelected =
            panel.selectedImageGenerationId === generationId ||
            panel.selectedVideoGenerationId === generationId ||
            panel.selectedAiVideoGenerationId === generationId;

        // If this is the selected generation, find a replacement
        if (isSelected) {
            const replacement = await prisma.generationHistory.findFirst({
                where: {
                    panelId: panel.id,
                    generationType: generation.generationType,
                    status: "SUCCESS",
                    id: { not: generationId },
                },
                orderBy: {
                    createdAt: "desc",
                },
            });

            if (replacement) {
                await GenerationService.selectGeneration(panel.id, replacement.id, replacement.generationType as GenerationType);
            } else {
                // No replacement found, clear selection
                const updateData: {
                    selectedImageGenerationId?: null;
                    selectedVideoGenerationId?: null;
                    selectedAiVideoGenerationId?: null;
                    imageUrl?: null;
                    videoUrl?: null;
                    aiVideoUrl?: null;
                } = {};

                if (generation.generationType === "image") {
                    updateData.selectedImageGenerationId = null;
                    updateData.imageUrl = null;
                } else if (generation.generationType === "video") {
                    updateData.selectedVideoGenerationId = null;
                    updateData.videoUrl = null;
                } else if (generation.generationType === "aiVideo") {
                    updateData.selectedAiVideoGenerationId = null;
                    updateData.aiVideoUrl = null;
                }

                await prisma.panel.update({
                    where: { id: panel.id },
                    data: updateData,
                });
            }
        }

        // Delete the generation record
        await prisma.generationHistory.delete({
            where: { id: generationId },
        });

        logger.debug(`[GenerationService] Deleted generation ${generationId} (DEPRECATED - use ArtifactService)`);
    }
}

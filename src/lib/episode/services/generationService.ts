/**
 * Generation Service
 * Manages panel media generation history and selection
 */

import prisma from "@/lib/infra/db";
import { logger } from "@/lib/infra/logger";

export type GenerationType = "image" | "video" | "aiVideo";

export interface CreateImageGenerationParams {
    panelId: string;
    imageUrl?: string | null; // Optional for failed generations
    imageData?: Buffer | null;
    similarityScore?: number | null;
    prompt?: string | null;
    metadata?: Record<string, unknown> | null;
    status?: string;
    errorMessage?: string | null;
    autoSelect?: boolean; // If true and this is the first successful generation, auto-select it
}

export interface CreateVideoGenerationParams {
    panelId: string;
    videoUrl?: string | null;
    aiVideoUrl?: string | null;
    videoDuration?: number | null;
    videoModel?: string | null;
    prompt?: string | null;
    metadata?: Record<string, unknown> | null;
    status?: string;
    autoSelect?: boolean;
}

export class GenerationService {
    /**
     * Get the next attempt number for a panel and generation type
     */
    private static async getNextAttemptNumber(
        panelId: string,
        generationType: GenerationType
    ): Promise<number> {
        const lastAttempt = await prisma.generationHistory.findFirst({
            where: {
                panelId,
                generationType,
            },
            orderBy: {
                attemptNumber: "desc",
            },
            select: {
                attemptNumber: true,
            },
        });

        return (lastAttempt?.attemptNumber || 0) + 1;
    }

    /**
     * Create an image generation record
     */
    static async createImageGeneration(
        params: CreateImageGenerationParams
    ): Promise<{ id: string; attemptNumber: number }> {
        const attemptNumber = await this.getNextAttemptNumber(params.panelId, "image");
        const status = params.status || "SUCCESS";

        const generation = await prisma.generationHistory.create({
            data: {
                panelId: params.panelId,
                attemptNumber,
                generationType: "image",
                imageUrl: params.imageUrl || null, // Use null instead of empty string for failed generations
                imageData: params.imageData ? new Uint8Array(params.imageData) : null,
                similarityScore: params.similarityScore || null,
                prompt: params.prompt || null,
                metadata: params.metadata ? JSON.stringify(params.metadata) : null,
                status,
                errorMessage: params.errorMessage || null,
            },
        });

        // Auto-select if this is the first successful generation
        if (params.autoSelect !== false && status === "SUCCESS") {
            const panel = await prisma.panel.findUnique({
                where: { id: params.panelId },
                select: { selectedImageGenerationId: true },
            });

            if (!panel?.selectedImageGenerationId) {
                await this.selectGeneration(params.panelId, generation.id, "image");
            }
        }

        logger.debug(
            `[GenerationService] Created image generation ${generation.id} for panel ${params.panelId} (attempt ${attemptNumber})`
        );

        return { id: generation.id, attemptNumber };
    }

    /**
     * Create a video generation record
     */
    static async createVideoGeneration(
        params: CreateVideoGenerationParams
    ): Promise<{ id: string; attemptNumber: number; type: GenerationType }> {
        const status = params.status || "SUCCESS";

        // Determine generation type based on which URLs are provided
        let generationType: GenerationType = "video";
        if (params.aiVideoUrl && !params.videoUrl) {
            generationType = "aiVideo";
        }

        const attemptNumber = await this.getNextAttemptNumber(params.panelId, generationType);

        const generation = await prisma.generationHistory.create({
            data: {
                panelId: params.panelId,
                attemptNumber,
                generationType,
                videoUrl: params.videoUrl || null,
                aiVideoUrl: params.aiVideoUrl || null,
                videoDuration: params.videoDuration || null,
                videoModel: params.videoModel || null,
                prompt: params.prompt || null,
                metadata: params.metadata ? JSON.stringify(params.metadata) : null,
                status,
            },
        });

        // Auto-select if this is the first successful generation
        if (params.autoSelect !== false && status === "SUCCESS") {
            const panel = await prisma.panel.findUnique({
                where: { id: params.panelId },
                select: {
                    selectedVideoGenerationId: true,
                    selectedAiVideoGenerationId: true,
                },
            });

            if (generationType === "video" && !panel?.selectedVideoGenerationId) {
                await this.selectGeneration(params.panelId, generation.id, "video");
            } else if (generationType === "aiVideo" && !panel?.selectedAiVideoGenerationId) {
                await this.selectGeneration(params.panelId, generation.id, "aiVideo");
            }
        }

        logger.debug(
            `[GenerationService] Created ${generationType} generation ${generation.id} for panel ${params.panelId} (attempt ${attemptNumber})`
        );

        return { id: generation.id, attemptNumber, type: generationType };
    }

    /**
     * Select a generation to use for a panel
     */
    static async selectGeneration(
        panelId: string,
        generationId: string,
        type: GenerationType
    ): Promise<void> {
        // Verify the generation exists and belongs to the panel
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

        // For image generations, ensure imageUrl exists
        if (type === "image" && !generation.imageUrl) {
            throw new Error(`Cannot select an image generation without an imageUrl`);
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
            `[GenerationService] Selected ${type} generation ${generationId} for panel ${panelId}`
        );
    }

    /**
     * Get the selected media URL for a panel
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
     * Delete a generation record
     * If it's the currently selected generation, selects the latest successful generation or clears selection
     */
    static async deleteGeneration(generationId: string): Promise<void> {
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
                await this.selectGeneration(panel.id, replacement.id, replacement.generationType as GenerationType);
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

        logger.debug(`[GenerationService] Deleted generation ${generationId}`);
    }

    /**
     * Get all generations for a panel, optionally filtered by type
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
}

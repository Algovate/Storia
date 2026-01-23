/**
 * Image Artifact Service
 * Manages image artifact history for all resource types (characters, locations, items, panels, scenes, etc.)
 * Supports batch tracking for "抽卡" (gacha) style generation
 * 
 * Note: This class uses only static methods as it's a service utility class.
 * This is a common pattern for stateless service classes.
 */

import prisma from "@/lib/infra/db";
import { logger } from "@/lib/infra/logger";
import { getArtifactConfig } from "@/lib/config/server";
import { deletePublicFile } from "@/lib/image/operations";
import type { ImageArtifactType } from "@prisma/client";
import { uuidv4Async } from "@/lib/utils/uuid";

export type ResourceType = "character" | "location" | "item" | "panel" | "scene" | "episode" | "series";

export interface SaveImageArtifactParams {
    artifactType: ImageArtifactType;
    resourceId: string;
    resourceType: ResourceType;
    imageUrl: string;
    thumbnailUrl?: string | null;
    imageData?: Buffer | null;
    prompt?: string | null;
    model?: string | null;
    metadata?: Record<string, unknown> | null;
    episodeId?: string | null;
    seriesId?: string | null;
    batchId?: string | null; // 批次ID：同一批抽卡的结果共享batchId
    generationIndex?: number | null; // 批次内的生成序号
    setActive?: boolean; // 是否设置为活动版本（默认false，让用户手动选择）
}

export interface GetImageArtifactHistoryParams {
    resourceType: ResourceType;
    resourceId: string;
    artifactType?: ImageArtifactType;
    batchId?: string | null;
    favorite?: boolean | null;
    limit?: number;
    offset?: number;
}

export class ImageArtifactService {
    /**
     * Get artifact limit for a specific type
     */
    private static getArtifactLimit(artifactType: ImageArtifactType): number {
        const config = getArtifactConfig();
        const limits = config.artifact_management.limits;

        const limitMap: Record<ImageArtifactType, keyof typeof limits> = {
            CHARACTER_REFERENCE: "character_reference",
            SCENE_REFERENCE: "scene_reference",
            LOCATION_REFERENCE: "location_reference",
            ITEM_REFERENCE: "item_reference",
            PANEL_IMAGE: "panel_image",
            END_FRAME: "end_frame",
            GRID_IMAGE: "grid_image",
            EPISODE_THUMBNAIL: "episode_thumbnail",
            STYLE_REFERENCE: "style_reference",
        };

        const limitKey = limitMap[artifactType];
        return limits[limitKey] || 10; // Default to 10 if not found
    }

    /**
     * Save a new image artifact and record history
     * Supports batch tracking for "抽卡" style generation
     */
    static async saveImageArtifact(
        params: SaveImageArtifactParams
    ): Promise<{ id: string; batchId: string }> {
        const config = getArtifactConfig();
        if (!config.artifact_management.enabled) {
            throw new Error("Artifact management is disabled");
        }

        // Generate batchId if not provided (for single generation)
        const batchId = params.batchId || await uuidv4Async();

        // If setActive is true, deactivate previous active records for this resource
        if (params.setActive) {
            await prisma.imageArtifactHistory.updateMany({
                where: {
                    resourceType: params.resourceType,
                    resourceId: params.resourceId,
                    artifactType: params.artifactType,
                    isActive: true,
                    isDeleted: false,
                },
                data: {
                    isActive: false,
                },
            });
        }

        // Create new artifact history record
        const artifact = await prisma.imageArtifactHistory.create({
            data: {
                artifactType: params.artifactType,
                resourceId: params.resourceId,
                resourceType: params.resourceType,
                imageUrl: params.imageUrl,
                thumbnailUrl: params.thumbnailUrl || null,
                imageData: params.imageData ? new Uint8Array(params.imageData) : null,
                prompt: params.prompt || null,
                model: params.model || null,
                metadata: params.metadata ? JSON.stringify(params.metadata) : null,
                episodeId: params.episodeId || null,
                seriesId: params.seriesId || null,
                isActive: params.setActive || false,
                batchId,
                generationIndex: params.generationIndex || null,
            },
        });

        logger.debug(
            `[ImageArtifactService] Saved image artifact ${artifact.id} for ${params.resourceType}:${params.resourceId} (type: ${params.artifactType}, batch: ${batchId})`
        );

        // Cleanup old artifacts if configured
        if (config.artifact_management.cleanup.cleanup_on_save) {
            await ImageArtifactService.cleanupOldArtifacts(
                params.resourceType,
                params.resourceId,
                params.artifactType
            );
        }

        return { id: artifact.id, batchId };
    }

    /**
     * Get image artifact history for a specific resource
     * IMPORTANT: Only returns history for the specified resourceId, not all resources
     */
    static async getImageArtifactHistory(
        params: GetImageArtifactHistoryParams
    ): Promise<{
        artifacts: Array<{
            id: string;
            artifactType: ImageArtifactType;
            imageUrl: string;
            thumbnailUrl: string | null;
            prompt: string | null;
            model: string | null;
            metadata: string | null;
            isActive: boolean;
            isFavorite: boolean;
            batchId: string | null;
            generationIndex: number | null;
            createdAt: Date;
        }>;
        total: number;
    }> {
        const where: {
            resourceType: ResourceType;
            resourceId: string;
            isDeleted: boolean;
            artifactType?: ImageArtifactType;
            batchId?: string;
            isFavorite?: boolean;
        } = {
            resourceType: params.resourceType,
            resourceId: params.resourceId, // CRITICAL: Only query this specific resource
            isDeleted: false,
        };

        if (params.artifactType) {
            where.artifactType = params.artifactType;
        }

        if (params.batchId) {
            where.batchId = params.batchId;
        }

        if (params.favorite !== null && params.favorite !== undefined) {
            where.isFavorite = params.favorite;
        }

        const [artifacts, total] = await Promise.all([
            prisma.imageArtifactHistory.findMany({
                where,
                select: {
                    id: true,
                    artifactType: true,
                    imageUrl: true,
                    thumbnailUrl: true,
                    prompt: true,
                    model: true,
                    metadata: true,
                    isActive: true,
                    isFavorite: true,
                    batchId: true,
                    generationIndex: true,
                    createdAt: true,
                },
                orderBy: {
                    createdAt: "desc",
                },
                take: params.limit || 50,
                skip: params.offset || 0,
            }),
            prisma.imageArtifactHistory.count({ where }),
        ]);

        return { artifacts, total };
    }

    /**
     * Get image artifact history by batch (for "抽卡" comparison)
     * IMPORTANT: Only returns artifacts for the specified resourceId
     */
    static async getImageArtifactHistoryByBatch(
        resourceType: ResourceType,
        resourceId: string,
        batchId: string
    ): Promise<Array<{
        id: string;
        artifactType: ImageArtifactType;
        imageUrl: string;
        thumbnailUrl: string | null;
        prompt: string | null;
        model: string | null;
        metadata: string | null;
        isActive: boolean;
        isFavorite: boolean;
        generationIndex: number | null;
        createdAt: Date;
    }>> {
        const artifacts = await prisma.imageArtifactHistory.findMany({
            where: {
                resourceType,
                resourceId, // CRITICAL: Only query this specific resource
                batchId,
                isDeleted: false,
            },
            select: {
                id: true,
                artifactType: true,
                imageUrl: true,
                thumbnailUrl: true,
                prompt: true,
                model: true,
                metadata: true,
                isActive: true,
                isFavorite: true,
                generationIndex: true,
                createdAt: true,
            },
            orderBy: {
                generationIndex: "asc", // Order by generation index within batch
            },
        });

        return artifacts;
    }

    /**
     * Set an artifact as active (deactivates previous active ones)
     */
    static async setActiveImageArtifact(
        resourceType: ResourceType,
        resourceId: string,
        artifactId: string
    ): Promise<void> {
        // Verify artifact exists and belongs to the resource
        const artifact = await prisma.imageArtifactHistory.findFirst({
            where: {
                id: artifactId,
                resourceType,
                resourceId, // CRITICAL: Verify it belongs to this resource
                isDeleted: false,
            },
        });

        if (!artifact) {
            throw new Error(
                `Image artifact ${artifactId} not found for ${resourceType}:${resourceId}`
            );
        }

        // Deactivate all other active artifacts for this resource and artifact type
        await prisma.imageArtifactHistory.updateMany({
            where: {
                resourceType,
                resourceId,
                artifactType: artifact.artifactType,
                isActive: true,
                id: { not: artifactId },
                isDeleted: false,
            },
            data: {
                isActive: false,
            },
        });

        // Activate this artifact
        await prisma.imageArtifactHistory.update({
            where: { id: artifactId },
            data: { isActive: true },
        });

        logger.debug(
            `[ImageArtifactService] Set image artifact ${artifactId} as active for ${resourceType}:${resourceId}`
        );
    }

    /**
     * Mark/unmark artifact as favorite
     */
    static async markImageAsFavorite(
        resourceType: ResourceType,
        resourceId: string,
        artifactId: string,
        isFavorite: boolean
    ): Promise<void> {
        // Verify artifact exists and belongs to the resource
        const artifact = await prisma.imageArtifactHistory.findFirst({
            where: {
                id: artifactId,
                resourceType,
                resourceId, // CRITICAL: Verify it belongs to this resource
                isDeleted: false,
            },
        });

        if (!artifact) {
            throw new Error(
                `Image artifact ${artifactId} not found for ${resourceType}:${resourceId}`
            );
        }

        await prisma.imageArtifactHistory.update({
            where: { id: artifactId },
            data: { isFavorite },
        });

        logger.debug(
            `[ImageArtifactService] Marked image artifact ${artifactId} as favorite=${isFavorite} for ${resourceType}:${resourceId}`
        );
    }

    /**
     * Delete an artifact (soft delete)
     */
    static async deleteImageArtifact(
        resourceType: ResourceType,
        resourceId: string,
        artifactId: string
    ): Promise<void> {
        // Verify artifact exists and belongs to the resource
        const artifact = await prisma.imageArtifactHistory.findFirst({
            where: {
                id: artifactId,
                resourceType,
                resourceId, // CRITICAL: Verify it belongs to this resource
                isDeleted: false,
            },
        });

        if (!artifact) {
            throw new Error(
                `Image artifact ${artifactId} not found for ${resourceType}:${resourceId}`
            );
        }

        // Soft delete
        await prisma.imageArtifactHistory.update({
            where: { id: artifactId },
            data: { isDeleted: true, isActive: false },
        });

        // If this was the active artifact, try to find a replacement
        if (artifact.isActive) {
            const replacement = await prisma.imageArtifactHistory.findFirst({
                where: {
                    resourceType,
                    resourceId,
                    artifactType: artifact.artifactType,
                    isDeleted: false,
                    id: { not: artifactId },
                },
                orderBy: {
                    createdAt: "desc",
                },
            });

            if (replacement) {
                await ImageArtifactService.setActiveImageArtifact(resourceType, resourceId, replacement.id);
            }
        }

        logger.debug(
            `[ImageArtifactService] Deleted image artifact ${artifactId} for ${resourceType}:${resourceId}`
        );
    }

    /**
     * Restore a deleted artifact
     */
    static async restoreImageArtifact(
        resourceType: ResourceType,
        resourceId: string,
        artifactId: string
    ): Promise<void> {
        // Verify artifact exists and belongs to the resource
        const artifact = await prisma.imageArtifactHistory.findFirst({
            where: {
                id: artifactId,
                resourceType,
                resourceId,
                isDeleted: true, // Must be deleted to restore
            },
        });

        if (!artifact) {
            throw new Error(
                `Deleted image artifact ${artifactId} not found for ${resourceType}:${resourceId}`
            );
        }

        await prisma.imageArtifactHistory.update({
            where: { id: artifactId },
            data: { isDeleted: false },
        });

        logger.debug(
            `[ImageArtifactService] Restored image artifact ${artifactId} for ${resourceType}:${resourceId}`
        );
    }

    /**
     * Compare multiple artifacts (must all belong to the same resource)
     */
    static async compareImageArtifacts(
        resourceType: ResourceType,
        resourceId: string,
        artifactIds: string[]
    ): Promise<Array<{
        id: string;
        artifactType: ImageArtifactType;
        imageUrl: string;
        thumbnailUrl: string | null;
        prompt: string | null;
        model: string | null;
        metadata: string | null;
        isActive: boolean;
        isFavorite: boolean;
        batchId: string | null;
        generationIndex: number | null;
        createdAt: Date;
    }>> {
        // Verify all artifacts belong to the resource
        const artifacts = await prisma.imageArtifactHistory.findMany({
            where: {
                id: { in: artifactIds },
                resourceType,
                resourceId, // CRITICAL: Only artifacts from this resource
                isDeleted: false,
            },
            select: {
                id: true,
                artifactType: true,
                imageUrl: true,
                thumbnailUrl: true,
                prompt: true,
                model: true,
                metadata: true,
                isActive: true,
                isFavorite: true,
                batchId: true,
                generationIndex: true,
                createdAt: true,
            },
            orderBy: {
                createdAt: "desc",
            },
        });

        if (artifacts.length !== artifactIds.length) {
            throw new Error(
                `Some artifacts not found or do not belong to ${resourceType}:${resourceId}`
            );
        }

        return artifacts;
    }

    /**
     * Cleanup old artifacts for a specific resource
     * Keeps the most recent N records (N = limit from config)
     * Always preserves: isActive=true, isFavorite=true, recent days
     */
    static async cleanupOldArtifacts(
        resourceType: ResourceType,
        resourceId: string,
        artifactType: ImageArtifactType
    ): Promise<number> {
        const config = getArtifactConfig();
        if (!config.artifact_management.cleanup.auto_cleanup) {
            return 0;
        }

        const limit = ImageArtifactService.getArtifactLimit(artifactType);
        const preserveRecentDays = config.artifact_management.cleanup.preserve_recent_days || 0;
        const preserveActive = config.artifact_management.cleanup.preserve_active;
        const preserveFavorites = config.artifact_management.cleanup.preserve_favorites;

        const cutoffDate = preserveRecentDays > 0
            ? new Date(Date.now() - preserveRecentDays * 24 * 60 * 60 * 1000)
            : null;

        // Get all artifacts for this resource and type
        const allArtifacts = await prisma.imageArtifactHistory.findMany({
            where: {
                resourceType,
                resourceId,
                artifactType,
                isDeleted: false,
            },
            orderBy: {
                createdAt: "desc",
            },
        });

        // Identify artifacts to preserve
        const preserveIds = new Set<string>();
        const artifactsToDelete: string[] = [];

        for (const artifact of allArtifacts) {
            let shouldPreserve = false;

            // Preserve active artifacts
            if (preserveActive && artifact.isActive) {
                shouldPreserve = true;
            }

            // Preserve favorite artifacts
            if (preserveFavorites && artifact.isFavorite) {
                shouldPreserve = true;
            }

            // Preserve recent artifacts
            if (cutoffDate && artifact.createdAt >= cutoffDate) {
                shouldPreserve = true;
            }

            if (shouldPreserve) {
                preserveIds.add(artifact.id);
            }
        }

        // Keep the most recent N artifacts (including preserved ones)
        const artifactsToKeep = allArtifacts.slice(0, limit);
        for (const artifact of artifactsToKeep) {
            preserveIds.add(artifact.id);
        }

        // Identify artifacts to delete
        for (const artifact of allArtifacts) {
            if (!preserveIds.has(artifact.id)) {
                artifactsToDelete.push(artifact.id);
            }
        }

        if (artifactsToDelete.length === 0) {
            return 0;
        }

        // Soft delete old artifacts
        const result = await prisma.imageArtifactHistory.updateMany({
            where: {
                id: { in: artifactsToDelete },
            },
            data: {
                isDeleted: true,
                isActive: false, // Also deactivate deleted artifacts
            },
        });

        // Optionally delete physical files (if not referenced by other artifacts)
        // Note: This is a simple implementation - in production, you might want to check
        // if files are referenced by other records before deleting
        for (const artifactId of artifactsToDelete) {
            const artifact = allArtifacts.find(a => a.id === artifactId);
            if (artifact) {
                try {
                    if (artifact.imageUrl) {
                        // Check if this URL is used by other non-deleted artifacts
                        const otherUsage = await prisma.imageArtifactHistory.findFirst({
                            where: {
                                imageUrl: artifact.imageUrl,
                                isDeleted: false,
                                id: { not: artifactId },
                            },
                        });

                        if (!otherUsage && artifact.imageUrl.startsWith("/")) {
                            await deletePublicFile(artifact.imageUrl);
                        }
                    }

                    if (artifact.thumbnailUrl) {
                        const otherUsage = await prisma.imageArtifactHistory.findFirst({
                            where: {
                                thumbnailUrl: artifact.thumbnailUrl,
                                isDeleted: false,
                                id: { not: artifactId },
                            },
                        });

                        if (!otherUsage && artifact.thumbnailUrl.startsWith("/")) {
                            await deletePublicFile(artifact.thumbnailUrl);
                        }
                    }
                } catch (error) {
                    logger.warn(
                        `[ImageArtifactService] Failed to delete physical file for artifact ${artifactId}:`,
                        error
                    );
                }
            }
        }

        logger.debug(
            `[ImageArtifactService] Cleaned up ${result.count} old image artifacts for ${resourceType}:${resourceId} (type: ${artifactType})`
        );

        return result.count;
    }

    /**
     * Get artifact limit for a specific type (public API)
     */
    static getImageArtifactLimit(artifactType: ImageArtifactType): number {
        return ImageArtifactService.getArtifactLimit(artifactType);
    }
}

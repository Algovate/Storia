import prisma from "@/lib/infra/db";
import { safeParseJson } from "@/lib/utils/serialization";
import type { Prisma } from "@prisma/client";

/**
 * Series Service
 * 
 * Centralizes database operations and domain logic for the Series entity.
 */
export class SeriesService {
    /**
     * Find a series by ID with all relations and parsed JSON fields
     */
    static async findById(id: string) {
        const series = await prisma.series.findUnique({
            where: { id },
            include: {
                characters: {
                    include: {
                        forms: {
                            orderBy: { order: 'asc' }
                        }
                    }
                },
                locations: true,
                episodes: {
                    select: {
                        id: true,
                        name: true,
                        episodeNumber: true,
                        updatedAt: true,
                    },
                    orderBy: { episodeNumber: 'asc' }
                },
            },
        });

        if (!series) return null;

        return this.parseSeriesFields(series);
    }

    /**
     * Parse JSON string fields into objects for a series record
     */
    static parseSeriesFields<T extends { 
        sanitizationConfig?: any, 
        consistencyProfile?: any,
        bgmConfig?: any,
        narratorVoiceConfig?: any,
        colorPalette?: any,
        dialogueRules?: any,
        propsConfig?: any,
        terminology?: any,
        productionLocks?: any,
        qaChecks?: any
    }>(series: T) {
        return {
            ...series,
            sanitizationConfig: safeParseJson(series.sanitizationConfig, null),
            consistencyProfile: safeParseJson(series.consistencyProfile, null),
            bgmConfig: safeParseJson(series.bgmConfig, null),
            narratorVoiceConfig: safeParseJson(series.narratorVoiceConfig, null),
            colorPalette: safeParseJson(series.colorPalette, null),
            dialogueRules: safeParseJson(series.dialogueRules, null),
            propsConfig: safeParseJson(series.propsConfig, null),
            terminology: safeParseJson(series.terminology, null),
            productionLocks: safeParseJson(series.productionLocks, null),
            qaChecks: safeParseJson(series.qaChecks, null),
        };
    }

    /**
     * Update a series record with standardized JSON serialization
     */
    static async updateSeries(id: string, data: any) {
        const { toJsonString } = await import("@/lib/utils/serialization");
        
        const updated = await prisma.series.update({
            where: { id },
            data: {
                name: data.name ?? undefined,
                description: data.description,
                stylePreset: data.stylePreset,
                styleDetail: data.styleDetail,
                globalNegativePrompt: data.globalNegativePrompt,
                consistencyProfile: toJsonString(data.consistencyProfile),
                bgmConfig: toJsonString(data.bgmConfig),
                narratorVoiceConfig: toJsonString(data.narratorVoiceConfig),
                ttsModel: data.ttsModel ?? undefined,
                colorPalette: toJsonString(data.colorPalette),
                lightingStyle: data.lightingStyle ?? undefined,
                textureStyle: data.textureStyle ?? undefined,
                dialogueRules: toJsonString(data.dialogueRules),
                propsConfig: toJsonString(data.propsConfig),
                cinematicStyle: data.cinematicStyle,
                soraGenerationStyle: data.soraGenerationStyle ?? undefined,
                terminology: toJsonString(data.terminology),
                toneGuideline: data.toneGuideline ?? undefined,
                productionLocks: toJsonString(data.productionLocks),
                qaChecks: toJsonString(data.qaChecks),
                imageResolution: data.imageResolution ?? undefined,
                imageGenModel: data.imageGenModel ?? undefined,
                referenceImageGenModel: data.referenceImageGenModel ?? undefined,
                imageEditModel: data.imageEditModel ?? undefined,
                highFidelityMode: data.highFidelityMode,
                videoModel: data.videoModel ?? undefined,
                representationType: data.representationType ?? undefined,
                panelingStrategy: data.panelingStrategy ?? undefined,
                sanitizationConfig: toJsonString(data.sanitizationConfig),
                productionStrategy: data.productionStrategy ?? undefined,
                targetDuration: data.targetDuration ?? undefined,
                aspectRatio: data.aspectRatio ?? undefined,
            },
        });

        return this.parseSeriesFields(updated);
    }

    /**
     * Get counts of related data to check if series is deletable
     */
    static async getSeriesCounts(id: string) {
        const [episodeCount, characterCount] = await Promise.all([
            prisma.episode.count({ where: { seriesId: id } }),
            prisma.seriesCharacter.count({ where: { seriesId: id } }),
        ]);
        return { episodeCount, characterCount };
    }

    /**
     * Delete a series and all its related data in a transaction
     */
    static async deleteSeries(id: string) {
        return await prisma.$transaction(async (tx) => {
            // Delete related resources that might not have cascades configured in DB
            await tx.episode.deleteMany({ where: { seriesId: id } });
            await tx.seriesCharacter.deleteMany({ where: { seriesId: id } });
            await tx.seriesLocation.deleteMany({ where: { seriesId: id } });
            await tx.seriesItem.deleteMany({ where: { seriesId: id } });
            
            return await tx.series.delete({ where: { id } });
        });
    }
}

import prisma from "@/lib/infra/db";
import { parseStyleLocks } from "@/lib/style/styleLocks";
import type { StyleLocks } from "@/types/style";
import type { PanelingStrategy } from "@/lib/story/panelingStrategy";

// Production locks structure
export interface ProductionLocks {
    imageGenModel?: string;
    imageEditModel?: string;
    videoModel?: string;
    panelingStrategy?: boolean;
    imageResolution?: string;
    videoResolution?: boolean;
    aspectRatio?: boolean;
    highFidelityMode?: boolean;
    thresholds?: {
        similarity?: number;
        color?: number;
        continuity?: number;
    };
    defaultAspectRatio?: string;
}

// QA checks structure
export interface QAChecks {
    mustCheck?: string[];  // e.g., ["color", "logo", "character"]
    thresholds?: {
        color?: number;
        similarity?: number;
        continuity?: number;
    };
}

// Effective baseline combining episode + series values
export interface EffectiveBaseline {
    // Visual
    stylePreset: string | null;
    styleDetail: string | null;
    globalNegativePrompt: string | null;
    colorPalette: unknown;
    lightingStyle: string | null;
    textureStyle: string | null;

    // Audio
    narratorVoiceConfig: unknown;
    ttsModel: string | null;
    dialogueRules: unknown;

    // Production
    imageGenModel: string | null;
    imageEditModel: string | null;
    videoModel: string | null;
    panelingStrategy: PanelingStrategy | null;
    imageResolution: string | null;
    highFidelityMode: boolean;

    // Content
    propsConfig: unknown;
    cinematicStyle: string | null;  // Changed from cameraLanguage
    terminology: unknown;
    toneGuideline: string | null;

    // QA
    qaChecks: QAChecks | null;
    productionLocks: ProductionLocks | null;
}

function parseJson<T>(raw: string | null | undefined): T | null {
    if (!raw) return null;
    try {
        return JSON.parse(raw) as T;
    } catch {
        return null;
    }
}

export class BaselineService {
    /**
     * Get effective baseline for a episode by merging episode values with series defaults.
     * Priority: episode value > series value > null
     */
    static async getEffectiveBaseline(episodeId: string): Promise<EffectiveBaseline | null> {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: { series: true },
        });

        if (!episode) return null;

        const series = episode.series;

        // Helper: use episode value if non-null, otherwise series value
        const pick = <T>(episodeVal: T | null | undefined, seriesVal: T | null | undefined): T | null => {
            return episodeVal ?? seriesVal ?? null;
        };

        return {
            // Visual
            stylePreset: pick(episode.stylePreset, series?.stylePreset),
            styleDetail: pick(episode.styleDetail, series?.styleDetail),
            globalNegativePrompt: pick(episode.globalNegativePrompt, series?.globalNegativePrompt),
            colorPalette: parseJson(series?.colorPalette),
            lightingStyle: series?.lightingStyle ?? null,
            textureStyle: series?.textureStyle ?? null,

            // Audio
            narratorVoiceConfig: parseJson(pick(episode.narratorVoiceConfig, series?.narratorVoiceConfig)),
            ttsModel: pick(episode.ttsModel, series?.ttsModel),
            dialogueRules: parseJson(series?.dialogueRules),

            // Production
            imageGenModel: pick(episode.imageGenModel, series?.imageGenModel),
            imageEditModel: pick(episode.imageEditModel, series?.imageEditModel),
            videoModel: pick(episode.videoModel, series?.videoModel),
            panelingStrategy: pick(
                (episode as { panelingStrategy?: PanelingStrategy | null }).panelingStrategy,
                (series as { panelingStrategy?: PanelingStrategy | null } | null)?.panelingStrategy
            ),
            imageResolution: pick(episode.imageResolution, series?.imageResolution),
            highFidelityMode: episode.highFidelityMode || (series?.highFidelityMode ?? false),

            // Content
            propsConfig: parseJson(series?.propsConfig),
            cinematicStyle: series?.cinematicStyle || null,
            terminology: parseJson(series?.terminology),
            toneGuideline: series?.toneGuideline ?? null,

            // QA
            qaChecks: parseJson<QAChecks>(series?.qaChecks),
            productionLocks: parseJson<ProductionLocks>(series?.productionLocks),
        };
    }

    /**
     * Check if a specific field is locked by series production locks.
     */
    static isFieldLocked(productionLocks: ProductionLocks | null, field: string): boolean {
        if (!productionLocks) return false;

        switch (field) {
            case "imageGenModel":
                return !!productionLocks.imageGenModel;
            case "imageEditModel":
                return !!productionLocks.imageEditModel;
            case "videoModel":
                return !!productionLocks.videoModel;
            case "imageResolution":
                return !!productionLocks.imageResolution;
            case "panelingStrategy":
                return !!productionLocks.panelingStrategy;
            case "videoResolution":
                return !!productionLocks.videoResolution;
            case "aspectRatio":
                return !!productionLocks.aspectRatio;
            case "highFidelityMode":
                return productionLocks.highFidelityMode !== undefined;
            default:
                return false;
        }
    }

    /**
     * Get locked fields list from production locks.
     */
    static getLockedFields(productionLocks: ProductionLocks | null): string[] {
        if (!productionLocks) return [];

        const locked: string[] = [];
        if (productionLocks.imageGenModel) locked.push("imageGenModel");
        if (productionLocks.imageEditModel) locked.push("imageEditModel");
        if (productionLocks.videoModel) locked.push("videoModel");
        if (productionLocks.imageResolution) locked.push("imageResolution");
        if (productionLocks.panelingStrategy) locked.push("panelingStrategy");
        if (productionLocks.videoResolution) locked.push("videoResolution");
        if (productionLocks.aspectRatio) locked.push("aspectRatio");
        if (productionLocks.highFidelityMode !== undefined) locked.push("highFidelityMode");

        return locked;
    }

    /**
     * Get QA threshold for a specific check type.
     * Falls back to defaults if not specified.
     */
    static getQAThreshold(qaChecks: QAChecks | null, checkType: string): number {
        const defaults: Record<string, number> = {
            color: 0.8,
            similarity: 0.7,
            continuity: 0.6,
        };

        return qaChecks?.thresholds?.[checkType as keyof typeof qaChecks.thresholds]
            ?? defaults[checkType]
            ?? 0.7;
    }

    /**
     * Check if a specific QA check is required.
     */
    static isQACheckRequired(qaChecks: QAChecks | null, checkType: string): boolean {
        if (!qaChecks?.mustCheck) return true; // If not specified, all checks are optional
        return qaChecks.mustCheck.includes(checkType);
    }

    /**
     * Sync series style to episode, respecting style locks.
     * @param episodeId - Episode ID to sync
     * @param forceLockedFields - If true, only sync locked fields. If false, sync locked fields and empty episode fields.
     * @returns Array of field names that were synced
     */
    static async syncSeriesStyle(episodeId: string, forceLockedFields: boolean = false): Promise<string[]> {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: { 
                series: {
                    select: {
                        styleLocks: true,
                        stylePreset: true,
                        styleDetail: true,
                        globalNegativePrompt: true,
                        colorPalette: true,
                        lightingStyle: true,
                        textureStyle: true,
                        cinematicStyle: true,
                        toneGuideline: true,
                    }
                }
            },
        });

        if (!episode?.series) return [];

        const styleLocks = parseStyleLocks(episode.series.styleLocks);
        const syncedFields: string[] = [];
        const updates: Record<string, unknown> = {};

        // Define all style fields that can be synced
        const styleFields = [
            'stylePreset',
            'styleDetail',
            'globalNegativePrompt',
            'colorPalette',
            'lightingStyle',
            'textureStyle',
            'cinematicStyle',
            'toneGuideline',
        ] as const;

        for (const field of styleFields) {
            const isLocked = styleLocks?.lockedFields?.includes(field) ?? false;
            const episodeValue = episode[field];
            const seriesValue = episode.series[field];

            // Determine if we should sync this field
            let shouldSync = false;
            if (forceLockedFields) {
                // Only sync locked fields
                shouldSync = isLocked === true && seriesValue !== null && seriesValue !== undefined;
            } else {
                // Sync locked fields OR empty episode fields
                shouldSync = (isLocked === true || !episodeValue) && seriesValue !== null && seriesValue !== undefined;
            }

            if (shouldSync) {
                updates[field] = seriesValue;
                syncedFields.push(field);
            }
        }

        // Apply updates if any
        if (Object.keys(updates).length > 0) {
            await prisma.episode.update({
                where: { id: episodeId },
                data: updates,
            });
        }

        return syncedFields;
    }

    /**
     * Check if a style field is locked by series style locks.
     */
    static isStyleFieldLocked(styleLocks: StyleLocks | null | undefined, field: string): boolean {
        if (!styleLocks?.lockedFields) return false;
        return styleLocks.lockedFields.includes(field);
    }

    /**
     * Get locked style fields list from style locks.
     */
    static getLockedStyleFields(styleLocks: StyleLocks | null | undefined): string[] {
        if (!styleLocks?.lockedFields) return [];
        return [...styleLocks.lockedFields];
    }
}

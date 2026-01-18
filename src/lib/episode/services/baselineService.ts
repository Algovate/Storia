import prisma from "@/lib/infra/db";

// Production locks structure
export interface ProductionLocks {
    imageGenModel?: string;
    imageEditModel?: string;
    videoModel?: string;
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
}

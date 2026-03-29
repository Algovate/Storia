"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast"; // Updated import to use named export if needed, or default
import type { Series } from "@/types/episode";
import type { SeriesFormState } from "@/types/series";
import {
    DEFAULT_GENERATION_ENGINE,
    type GenerationEngine
} from "@/lib/video/utils/videoConfigUtils";
import { parseProductionLocks } from "@/lib/utils/productionLocks";
import { apiGet, apiPatch, apiDelete } from "@/lib/utils/apiClient";
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";
import { DEFAULT_IMAGE_MODEL } from "@/lib/config/constants";
import { DEFAULT_PANELING_STRATEGY } from "@/lib/story/panelingStrategy";

interface UseSeriesDataOptions {
    seriesId: string;
}

// Helper function to safely parse JSON from string or return object
function parseJsonField<T>(value: unknown): T | null {
    if (!value) return null;
    if (typeof value === "string") {
        try {
            return JSON.parse(value) as T;
        } catch {
            return null;
        }
    }
    return value as T;
}

// Helper function to extract generationEngine from productionLocks
function extractGenerationEngine(
    data: Series,
    locks: Record<string, unknown>
): GenerationEngine {
    const dataWithOptionalGenerationEngine = data as unknown as { generationEngine?: GenerationEngine };
    if (
        dataWithOptionalGenerationEngine.generationEngine === "native" ||
        dataWithOptionalGenerationEngine.generationEngine === "stitched"
    ) {
        return dataWithOptionalGenerationEngine.generationEngine;
    }
    return locks.generationEngine === "native" || locks.generationEngine === "stitched"
        ? locks.generationEngine
        : DEFAULT_GENERATION_ENGINE;
}

// Helper function to parse color palette to string format
function parseColorPaletteToString(colorPalette: unknown): string {
    const parsed = parseJsonField<{ hex?: string[] }>(colorPalette);
    return parsed?.hex?.join(", ") || "";
}

// Helper function to check if a lock field is enabled
function isLockEnabled(lockValue: unknown): boolean {
    return lockValue !== undefined;
}

// Helper function to build production locks object from form state
function buildProductionLocks(formState: SeriesFormState): Record<string, string | boolean> {
    const locks: Record<string, string | boolean> = {};

    // Model locks (store the actual value)
    if (formState.lockImageGenModel) locks.imageGenModel = formState.imageGenModel;
    if (formState.lockImageEditModel) locks.imageEditModel = formState.imageEditModel;
    if (formState.lockVideoModel) locks.videoModel = formState.videoModel;

    // Boolean locks (store true)
    if (formState.lockImageResolution) locks.imageResolution = true;
    if (formState.lockHighFidelityMode) locks.highFidelityMode = true;
    if (formState.lockTargetDuration) locks.targetDuration = true;
    if (formState.lockPanelingStrategy) locks.panelingStrategy = true;
    if (formState.lockAspectRatio) locks.aspectRatio = true;
    if (formState.lockProductionStrategy) locks.productionStrategy = true;

    // Special handling for generationEngine
    // Store lockGenerationEngine explicitly to distinguish between default (undefined) and unlocked (false)
    locks.lockGenerationEngine = formState.lockGenerationEngine;

    // Store generationEngine value in productionLocks since it's not a column
    locks.generationEngine = formState.generationEngine;

    // Special handling for gridIncludeBlackFrame
    locks.lockGridIncludeBlackFrame = formState.lockGridIncludeBlackFrame;
    locks.gridIncludeBlackFrame = formState.gridIncludeBlackFrame;

    return locks;
}

// Helper function to build color palette object from string
function buildColorPalette(colorPaletteStr: string): { hex: string[] } | null {
    if (!colorPaletteStr.trim()) return null;
    const hexColors = colorPaletteStr.split(",").map(c => c.trim()).filter(Boolean);
    return hexColors.length > 0 ? { hex: hexColors } : null;
}

// Helper function to build API request body from form state
function buildSeriesUpdateBody(formState: SeriesFormState, productionLocks: Record<string, string | boolean>): Record<string, unknown> {
    return {
        name: formState.name,
        description: formState.description || null,
        representationType: formState.representationType,
        stylePreset: formState.stylePreset,
        styleDetail: formState.styleDetail || null,
        globalNegativePrompt: formState.globalNegativePrompt || null,
        colorPalette: buildColorPalette(formState.colorPalette),
        lightingStyle: formState.lightingStyle || null,
        textureStyle: formState.textureStyle || null,
        cinematicStyle: formState.cinematicStyle || null,
        soraGenerationStyle: formState.soraGenerationStyle || null,
        ttsModel: formState.ttsModel,
        toneGuideline: formState.toneGuideline || null,
        imageGenModel: formState.imageGenModel,
        referenceImageGenModel: formState.referenceImageGenModel || null,
        imageEditModel: formState.imageEditModel,
        videoModel: formState.videoModel,
        imageResolution: formState.imageResolution,
        highFidelityMode: formState.highFidelityMode,
        panelingStrategy: formState.panelingStrategy,
        productionLocks: Object.keys(productionLocks).length > 0 ? productionLocks : null,
        targetDuration: formState.targetDuration,
        aspectRatio: formState.aspectRatio,
        productionStrategy: formState.productionStrategy,
    };
}

const DEFAULT_FORM_STATE: SeriesFormState = {
    name: "",
    description: "",
    representationType: "comic",
    stylePreset: null,
    styleDetail: "",
    globalNegativePrompt: "",
    colorPalette: "",
    lightingStyle: "",
    textureStyle: "",
    cinematicStyle: null,
    soraGenerationStyle: "NARRATIVE_CINEMA",
    ttsModel: "volcengine",
    toneGuideline: "",
    imageGenModel: DEFAULT_IMAGE_MODEL,
    referenceImageGenModel: "",
    imageEditModel: "doubao-seededit-3-0-i2i",
    videoModel: "seedance-1-5-pro",
    imageResolution: "1K",
    highFidelityMode: false,
    lockImageGenModel: false,
    lockImageEditModel: false,
    lockVideoModel: false,
    lockImageResolution: false,
    lockHighFidelityMode: false,
    targetDuration: 90,
    lockTargetDuration: false,
    panelingStrategy: DEFAULT_PANELING_STRATEGY,
    lockPanelingStrategy: false,
    aspectRatio: "16:9",
    lockAspectRatio: false,
    productionStrategy: "cost-saving",
    lockProductionStrategy: true,
    generationEngine: DEFAULT_GENERATION_ENGINE,
    lockGenerationEngine: true,
    gridIncludeBlackFrame: false,
    lockGridIncludeBlackFrame: false,
};

export function useSeriesData({ seriesId }: UseSeriesDataOptions) {
    const router = useRouter();
    const toast = useToast();
    const toastRef = useRef(toast);

    const [series, setSeries] = useState<Series | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [hasChanges, setHasChanges] = useState(false);
    const [formState, setFormState] = useState<SeriesFormState>(DEFAULT_FORM_STATE);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    const fetchSeries = useCallback(async () => {
        try {
            const result = await apiGet<Series>(`/api/series/${seriesId}`);
            if (!result.success || !result.data) {
                throw new Error(result.error || "Failed to fetch series");
            }
            const data = result.data;
            setSeries(data);

            // Parse production locks
            const locks = parseProductionLocks(
                data.productionLocks as string | Record<string, unknown> | null | undefined
            );

            // Extract generationEngine (configuration value, not a lock flag)
            const generationEngineValue = extractGenerationEngine(data, locks);

            // Parse color palette
            const colorPaletteStr = parseColorPaletteToString(data.colorPalette);

            // Build form state from data and locks
            setFormState({
                name: data.name || "",
                description: data.description || "",
                representationType: data.representationType || null,
                stylePreset: data.stylePreset || null,
                styleDetail: data.styleDetail || "",
                globalNegativePrompt: data.globalNegativePrompt || "",
                colorPalette: colorPaletteStr,
                lightingStyle: data.lightingStyle || "",
                textureStyle: data.textureStyle || "",
                cinematicStyle: data.cinematicStyle || null,
                soraGenerationStyle: data.soraGenerationStyle || null,
                ttsModel: data.ttsModel || "volcengine",
                toneGuideline: data.toneGuideline || "",
                imageGenModel: data.imageGenModel || DEFAULT_IMAGE_MODEL,
                referenceImageGenModel: data.referenceImageGenModel || "",
                imageEditModel: data.imageEditModel || "doubao-seededit-3-0-i2i",
                videoModel: data.videoModel || "seedance-1-5-pro",
                imageResolution: data.imageResolution || "1K",
                highFidelityMode: data.highFidelityMode || false,
                panelingStrategy: data.panelingStrategy || DEFAULT_PANELING_STRATEGY,
                lockImageGenModel: isLockEnabled(locks.imageGenModel),
                lockImageEditModel: isLockEnabled(locks.imageEditModel),
                lockVideoModel: isLockEnabled(locks.videoModel),
                lockImageResolution: isLockEnabled(locks.imageResolution),
                lockHighFidelityMode: isLockEnabled(locks.highFidelityMode),
                targetDuration: data.targetDuration ?? EPISODE_DEFAULTS.targetDuration,
                lockTargetDuration: isLockEnabled(locks.targetDuration),
                lockPanelingStrategy: isLockEnabled(locks.panelingStrategy),
                aspectRatio: data.aspectRatio ?? "16:9",
                lockAspectRatio: isLockEnabled(locks.aspectRatio),
                productionStrategy: data.productionStrategy || "cost-saving",
                lockProductionStrategy: isLockEnabled(locks.productionStrategy),
                generationEngine: generationEngineValue,
                lockGenerationEngine: typeof locks.lockGenerationEngine === 'boolean'
                    ? locks.lockGenerationEngine
                    : true,
                gridIncludeBlackFrame: typeof locks.gridIncludeBlackFrame === 'boolean'
                    ? locks.gridIncludeBlackFrame
                    : false,
                lockGridIncludeBlackFrame: typeof locks.lockGridIncludeBlackFrame === 'boolean'
                    ? locks.lockGridIncludeBlackFrame
                    : false,
            });
        } catch (error) {
            console.error("Failed to fetch series:", error);
            toastRef.current.error("加载系列失败");
        } finally {
            setIsLoading(false);
        }
    }, [seriesId]);

    useEffect(() => {
        fetchSeries();
    }, [fetchSeries]);

    const updateField = useCallback(<K extends keyof SeriesFormState>(
        key: K,
        value: SeriesFormState[K]
    ) => {
        setFormState(prev => ({ ...prev, [key]: value }));
        setHasChanges(true);
    }, []);

    const save = useCallback(async (override?: Partial<SeriesFormState>): Promise<{ success: boolean; message?: string }> => {
        setIsSaving(true);
        const stateToSave = { ...formState, ...override };

        try {
            // Build production locks object
            const productionLocks = buildProductionLocks(stateToSave);

            // Build API request body
            const requestBody = buildSeriesUpdateBody(stateToSave, productionLocks);

            const result = await apiPatch(`/api/series/${seriesId}`, requestBody);
            if (!result.success) {
                throw new Error(result.error || "Failed to save");
            }

            if (override) {
                setFormState(prev => ({ ...prev, ...override }));
            }

            setHasChanges(false);
            router.refresh();
            return { success: true, message: "系列设置已保存" };
        } catch {
            return { success: false, message: "保存失败" };
        } finally {
            setIsSaving(false);
        }
    }, [seriesId, formState, router]);

    const deleteSeries = useCallback(async (force: boolean = false): Promise<{ success: boolean; status?: number; message?: string }> => {
        try {
            const url = force ? `/api/series/${seriesId}?force=true` : `/api/series/${seriesId}`;
            const result = await apiDelete(url);

            if (!result.success) {
                return {
                    success: false,
                    status: result.status,
                    message: result.error || "Failed to delete"
                };
            }

            toastRef.current.success("系列已删除");
            router.push("/");
            return { success: true };
        } catch (error) {
            const msg = error instanceof Error ? error.message : "删除失败";
            toastRef.current.error(msg);
            return { success: false, message: msg };
        }
    }, [seriesId, router]);

    const discardChanges = useCallback(() => {
        setHasChanges(false);
    }, []);

    return {
        series,
        isLoading,
        isSaving,
        hasChanges,
        formState,
        updateField,
        save,
        deleteSeries,
        discardChanges,
        refreshSeries: fetchSeries,
    };
}

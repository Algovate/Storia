"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast"; // Updated import to use named export if needed, or default
import type { Series } from "@/types/episode";
import type { SeriesFormState } from "@/types/series";
import { DEFAULT_SINGLE_CLIP_MODE } from "@/lib/video/utils/videoConfigUtils";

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

// Helper function to extract singleClipMode from data or productionLocks
function extractSingleClipMode(
    data: Series,
    locks: Record<string, unknown>
): boolean {
    // Check if data has singleClipMode as a direct field (extracted by API)
    if (typeof (data as { singleClipMode?: boolean }).singleClipMode === 'boolean') {
        return (data as { singleClipMode: boolean }).singleClipMode;
    }
    // Otherwise read from parsed productionLocks
    return typeof locks.singleClipMode === 'boolean' 
        ? locks.singleClipMode 
        : DEFAULT_SINGLE_CLIP_MODE;
}

// Helper function to parse color palette to string format
function parseColorPaletteToString(colorPalette: unknown): string {
    const parsed = parseJsonField<{ hex?: string[] }>(colorPalette);
    return parsed?.hex?.join(", ") || "";
}

const DEFAULT_FORM_STATE: SeriesFormState = {
    name: "",
    description: "",
    representationType: "comic",
    sandiaoMode: false,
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
    imageGenModel: "doubao",
    imageEditModel: "doubao-seededit-3-0-i2i",
    videoModel: "volcengine-seedance-1-0-pro",
    imageResolution: "1K",
    highFidelityMode: false,
    lockImageGenModel: false,
    lockImageEditModel: false,
    lockVideoModel: false,
    lockImageResolution: false,
    lockHighFidelityMode: false,
    targetDuration: 90,
    lockTargetDuration: false,
    aspectRatio: "16:9",
    lockAspectRatio: false,
    productionStrategy: "cost-saving",
    lockProductionStrategy: true,
    singleClipMode: DEFAULT_SINGLE_CLIP_MODE,
    lockSingleClipMode: true,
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
            const res = await fetch(`/api/series/${seriesId}`);
            if (!res.ok) throw new Error("Failed to fetch series");
            const data = await res.json() as Series;
            setSeries(data);

            // Parse production locks
            // biome-ignore lint/correctness/useExhaustiveDependencies: parseJsonField is a stable utility function
            const locks = parseJsonField<Record<string, unknown>>(data.productionLocks) ?? {};

            // Extract singleClipMode (configuration value, not a lock flag)
            // biome-ignore lint/correctness/useExhaustiveDependencies: extractSingleClipMode is a stable utility function
            const singleClipModeValue = extractSingleClipMode(data, locks);

            // Parse color palette
            // biome-ignore lint/correctness/useExhaustiveDependencies: parseColorPaletteToString is a stable utility function
            const colorPaletteStr = parseColorPaletteToString(data.colorPalette);

            // Build form state from data and locks
            setFormState({
                name: data.name || "",
                description: data.description || "",
                representationType: data.representationType || null,
                sandiaoMode: data.sandiaoMode ?? false,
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
                imageGenModel: data.imageGenModel || "doubao",
                imageEditModel: data.imageEditModel || "doubao-seededit-3-0-i2i",
                videoModel: data.videoModel || "seedance-1-0-pro",
                imageResolution: data.imageResolution || "1K",
                highFidelityMode: data.highFidelityMode || false,
                lockImageGenModel: !!locks.imageGenModel,
                lockImageEditModel: !!locks.imageEditModel,
                lockVideoModel: !!locks.videoModel,
                lockImageResolution: !!locks.imageResolution,
                lockHighFidelityMode: locks.highFidelityMode !== undefined,
                targetDuration: data.targetDuration ?? 90,
                lockTargetDuration: locks.targetDuration !== undefined,
                aspectRatio: data.aspectRatio ?? "16:9",
                lockAspectRatio: locks.aspectRatio !== undefined,
                productionStrategy: data.productionStrategy || "cost-saving",
                lockProductionStrategy: locks.productionStrategy ?? true,
                singleClipMode: singleClipModeValue,
                lockSingleClipMode: typeof locks.lockSingleClipMode === 'boolean' 
                    ? locks.lockSingleClipMode 
                    : true,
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
            const productionLocks: Record<string, string | boolean | undefined> = {};
            if (stateToSave.lockImageGenModel) productionLocks.imageGenModel = stateToSave.imageGenModel;
            if (stateToSave.lockImageEditModel) productionLocks.imageEditModel = stateToSave.imageEditModel;
            if (stateToSave.lockVideoModel) productionLocks.videoModel = stateToSave.videoModel;
            if (stateToSave.lockImageResolution) productionLocks.imageResolution = true;
            if (stateToSave.lockHighFidelityMode) productionLocks.highFidelityMode = true;
            if (stateToSave.lockTargetDuration) productionLocks.targetDuration = true;
            if (stateToSave.lockAspectRatio) productionLocks.aspectRatio = true;
            if (stateToSave.lockProductionStrategy) productionLocks.productionStrategy = true;

            // Explicitly store lockSingleClipMode so we can distinguish between default (undefined) and unlocked (false)
            productionLocks.lockSingleClipMode = stateToSave.lockSingleClipMode;

            // Store singleClipMode value in productionLocks since it's not a column
            productionLocks.singleClipMode = stateToSave.singleClipMode;

            // Build color palette object
            let colorPalette = null;
            if (stateToSave.colorPalette.trim()) {
                const hexColors = stateToSave.colorPalette.split(",").map(c => c.trim()).filter(Boolean);
                colorPalette = { hex: hexColors };
            }

            const res = await fetch(`/api/series/${seriesId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: stateToSave.name,
                    description: stateToSave.description || null,
                    representationType: stateToSave.representationType,
                    sandiaoMode: stateToSave.sandiaoMode,
                    stylePreset: stateToSave.stylePreset,
                    styleDetail: stateToSave.styleDetail || null,
                    globalNegativePrompt: stateToSave.globalNegativePrompt || null,
                    colorPalette,
                    lightingStyle: stateToSave.lightingStyle || null,
                    textureStyle: stateToSave.textureStyle || null,
                    cinematicStyle: stateToSave.cinematicStyle || null,
                    soraGenerationStyle: stateToSave.soraGenerationStyle || null,
                    ttsModel: stateToSave.ttsModel,
                    toneGuideline: stateToSave.toneGuideline || null,
                    imageGenModel: stateToSave.imageGenModel,
                    imageEditModel: stateToSave.imageEditModel,
                    videoModel: stateToSave.videoModel,
                    imageResolution: stateToSave.imageResolution,
                    highFidelityMode: stateToSave.highFidelityMode,
                    productionLocks: Object.keys(productionLocks).length > 0 ? productionLocks : null,
                    targetDuration: stateToSave.targetDuration,
                    aspectRatio: stateToSave.aspectRatio,
                    productionStrategy: stateToSave.productionStrategy, // Added field
                }),
            });

            if (!res.ok) throw new Error("Failed to save");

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
            const res = await fetch(url, { method: "DELETE" });

            if (!res.ok) {
                const data = await res.json();
                return {
                    success: false,
                    status: res.status,
                    message: data.error || "Failed to delete"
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

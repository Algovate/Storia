"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui";
import type { Series } from "@/types/episode";
import type { RepresentationType } from "@/lib/style/profiles";

interface UseSeriesDataOptions {
    seriesId: string;
}

interface SeriesFormState {
    name: string;
    description: string;
    representationType: RepresentationType | null;
    stylePreset: string | null;
    styleDetail: string;
    globalNegativePrompt: string;
    colorPalette: string;
    lightingStyle: string;
    textureStyle: string;
    ttsModel: string;
    toneGuideline: string;
    imageGenModel: string;
    videoModel: string;
    imageResolution: string;
    highFidelityMode: boolean;
    lockImageGenModel: boolean;
    lockVideoModel: boolean;
    lockImageResolution: boolean;
    lockHighFidelityMode: boolean;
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
    ttsModel: "volcengine",
    toneGuideline: "",
    imageGenModel: "gemini",
    videoModel: "volcengine-seedance",
    imageResolution: "1K",
    highFidelityMode: false,
    lockImageGenModel: false,
    lockVideoModel: false,
    lockImageResolution: false,
    lockHighFidelityMode: false,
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
            const data = await res.json();
            setSeries(data);

            // Parse production locks
            let locks: Record<string, boolean> = {};
            if (data.productionLocks) {
                try {
                    locks = typeof data.productionLocks === "string"
                        ? JSON.parse(data.productionLocks)
                        : data.productionLocks;
                } catch { /* ignore */ }
            }

            // Parse color palette
            let colorPaletteStr = "";
            if (data.colorPalette) {
                try {
                    const palette = typeof data.colorPalette === "string"
                        ? JSON.parse(data.colorPalette)
                        : data.colorPalette;
                    colorPaletteStr = palette.hex?.join(", ") || "";
                } catch { /* ignore */ }
            }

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
                ttsModel: data.ttsModel || "volcengine",
                toneGuideline: data.toneGuideline || "",
                imageGenModel: data.imageGenModel || "gemini",
                videoModel: data.videoModel || "volcengine-seedance",
                imageResolution: data.imageResolution || "1K",
                highFidelityMode: data.highFidelityMode || false,
                lockImageGenModel: !!locks.imageGenModel,
                lockVideoModel: !!locks.videoModel,
                lockImageResolution: !!locks.imageResolution,
                lockHighFidelityMode: locks.highFidelityMode !== undefined,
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

    const save = useCallback(async (): Promise<boolean> => {
        setIsSaving(true);
        try {
            // Build production locks object
            const productionLocks: Record<string, string | boolean | undefined> = {};
            if (formState.lockImageGenModel) productionLocks.imageGenModel = formState.imageGenModel;
            if (formState.lockVideoModel) productionLocks.videoModel = formState.videoModel;
            if (formState.lockImageResolution) productionLocks.imageResolution = formState.imageResolution;
            if (formState.lockHighFidelityMode) productionLocks.highFidelityMode = formState.highFidelityMode;

            // Build color palette object
            let colorPalette = null;
            if (formState.colorPalette.trim()) {
                const hexColors = formState.colorPalette.split(",").map(c => c.trim()).filter(Boolean);
                colorPalette = { hex: hexColors };
            }

            const res = await fetch(`/api/series/${seriesId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: formState.name,
                    description: formState.description || null,
                    representationType: formState.representationType,
                    stylePreset: formState.stylePreset,
                    styleDetail: formState.styleDetail || null,
                    globalNegativePrompt: formState.globalNegativePrompt || null,
                    colorPalette,
                    lightingStyle: formState.lightingStyle || null,
                    textureStyle: formState.textureStyle || null,
                    ttsModel: formState.ttsModel,
                    toneGuideline: formState.toneGuideline || null,
                    imageGenModel: formState.imageGenModel,
                    videoModel: formState.videoModel,
                    imageResolution: formState.imageResolution,
                    highFidelityMode: formState.highFidelityMode,
                    productionLocks: Object.keys(productionLocks).length > 0 ? productionLocks : null,
                }),
            });

            if (!res.ok) throw new Error("Failed to save");
            toastRef.current.success("系列设置已保存");
            setHasChanges(false);
            router.refresh();
            return true;
        } catch {
            toastRef.current.error("保存失败");
            return false;
        } finally {
            setIsSaving(false);
        }
    }, [seriesId, formState, router]);

    const deleteSeries = useCallback(async (): Promise<boolean> => {
        try {
            const res = await fetch(`/api/series/${seriesId}`, { method: "DELETE" });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.message || "Failed to delete");
            }
            toastRef.current.success("系列已删除");
            router.push("/");
            return true;
        } catch (error) {
            const msg = error instanceof Error ? error.message : "删除失败";
            toastRef.current.error(msg);
            return false;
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

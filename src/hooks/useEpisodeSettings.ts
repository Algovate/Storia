"use client";

import { useState, useEffect, useCallback } from "react";
import { useToast } from "@/components/ui";
import type { Episode, VoiceConfig, Series } from "@/types/episode";
import type { RepresentationType } from "@/lib/style/profiles";
import { getGenerationEngine, DEFAULT_GENERATION_ENGINE, type GenerationEngine } from "@/lib/video/utils/videoConfigUtils";
import { parseProductionLocks } from "@/lib/utils/productionLocks";
import { parseStyleLocks } from "@/lib/style/styleLocks";
import { apiGet, apiPatch, apiPost } from "@/lib/utils/apiClient";
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";
import { DEFAULT_IMAGE_MODEL, DEFAULT_TTS_MODEL } from "@/lib/config/constants";
import { DEFAULT_PANELING_STRATEGY, type PanelingStrategy } from "@/lib/story/panelingStrategy";

export interface SettingsFormState {
    aspectRatio: string;
    videoModel: string;
    ttsModel: string;
    representationType: RepresentationType;
    panelingStrategy: PanelingStrategy;
    stylePreset: string | null;
    styleDetail: string;
    soraGenerationStyle: string | null;
    globalNegativePrompt: string;
    narratorVoiceId: string;
    narratorVoiceConfig: VoiceConfig | null;
    enableModelAudio: boolean;
    narrationPreference: "auto" | "low" | "none";
    imageGenModel: string;
    imageEditModel: string;
    skipConsistencyCheck: boolean;

    transitionDuration: number;
    targetDuration: number;
    productionStrategy: string;
    referenceStrategy: string;
    promptStrategy: "AUTO_TEMPLATE" | "OMNI_REF";
    referenceInputMode: "SINGLE_IMAGE" | "MULTI_IMAGE";
    singleImageSource: "RAW_FRAME" | "SMART_GRID";
    frameConstraintsPreference: "NONE" | "START_ONLY" | "START_END";
    mediaReferencePolicy: "IMAGE_ONLY" | "MULTI_MODAL";
    generationEngine: GenerationEngine;
    gridIncludeBlackFrame: boolean;
    styleReferenceImages: string | null;
}

const defaultFormState: SettingsFormState = {
    aspectRatio: "16:9",
    videoModel: "seedance-1-5-pro",
    ttsModel: DEFAULT_TTS_MODEL,
    representationType: "comic",
    panelingStrategy: DEFAULT_PANELING_STRATEGY,
    stylePreset: null,
    styleDetail: "",
    soraGenerationStyle: "NARRATIVE_CINEMA",
    globalNegativePrompt: "",
    narratorVoiceId: "",
    narratorVoiceConfig: null,
    enableModelAudio: false,
    narrationPreference: "auto",
    imageGenModel: DEFAULT_IMAGE_MODEL,
    imageEditModel: "doubao-seededit-3-0-i2i",
    skipConsistencyCheck: true,

    transitionDuration: 0.35,
    targetDuration: 90,
    productionStrategy: "cost-saving",
    referenceStrategy: "SINGLE_FRAME",
    promptStrategy: "AUTO_TEMPLATE",
    referenceInputMode: "SINGLE_IMAGE",
    singleImageSource: "RAW_FRAME",
    frameConstraintsPreference: "START_ONLY",
    mediaReferencePolicy: "MULTI_MODAL",
    generationEngine: DEFAULT_GENERATION_ENGINE,
    gridIncludeBlackFrame: true,
    styleReferenceImages: null,
};

/**
 * Build form state from episode data
 * Centralizes the logic for converting Episode data to SettingsFormState
 */
function buildFormStateFromEpisode(data: Episode): SettingsFormState {
    const legacyReferenceStrategy = data.referenceStrategy || "SINGLE_FRAME";
    const derivedReferenceInputMode = data.videoGenerationConfig?.referenceInputMode
        || (legacyReferenceStrategy === "MULTI_REFERENCE" ? "MULTI_IMAGE" : "SINGLE_IMAGE");
    const derivedSingleImageSource = data.videoGenerationConfig?.singleImageSource
        || (legacyReferenceStrategy === "SMART_GRID" ? "SMART_GRID" : "RAW_FRAME");
    const derivedPromptStrategy = data.videoGenerationConfig?.promptStrategy
        || (legacyReferenceStrategy === "OMNI_REF" || legacyReferenceStrategy === "MULTI_REFERENCE" ? "OMNI_REF" : "AUTO_TEMPLATE");

    return {
        aspectRatio: data.aspectRatio || "16:9",
        videoModel: data.videoModel || "seedance-1-5-pro",
        ttsModel: data.ttsModel || DEFAULT_TTS_MODEL,
        representationType: data.representationType || "comic",
        panelingStrategy: data.panelingStrategy || DEFAULT_PANELING_STRATEGY,
        stylePreset: data.stylePreset || null,
        styleDetail: data.styleDetail || "",
        soraGenerationStyle: data.soraGenerationStyle || null,
        globalNegativePrompt: data.globalNegativePrompt || "",
        narratorVoiceId: data.narratorVoiceConfig?.voiceId || "",
        narratorVoiceConfig: data.narratorVoiceConfig || null,
        enableModelAudio: data.videoGenerationConfig?.enableModelAudio ?? false,
        transitionDuration: data.videoGenerationConfig?.transitionDuration ?? 0.35,
        generationEngine: getGenerationEngine(data.videoGenerationConfig),
        gridIncludeBlackFrame: data.videoGenerationConfig?.gridIncludeBlackFrame ?? true,
        targetDuration: data.targetDuration || EPISODE_DEFAULTS.targetDuration,
        narrationPreference: (data.narrationPreference && ["auto", "low", "none"].includes(data.narrationPreference)
            ? data.narrationPreference : "auto") as "auto" | "low" | "none",
        imageGenModel: (data.imageGenModel && data.imageGenModel !== "doubao") ? data.imageGenModel : DEFAULT_IMAGE_MODEL, // Migrate legacy "doubao" to new default
        imageEditModel: data.imageEditModel || "doubao-seededit-3-0-i2i",
        skipConsistencyCheck: data.skipConsistencyCheck ?? true,

        productionStrategy: data.productionStrategy || "cost-saving",
        referenceStrategy: legacyReferenceStrategy,
        promptStrategy: derivedPromptStrategy,
        referenceInputMode: derivedReferenceInputMode,
        singleImageSource: derivedSingleImageSource,
        frameConstraintsPreference: data.videoGenerationConfig?.frameConstraintsPreference || "START_ONLY",
        mediaReferencePolicy: data.videoGenerationConfig?.mediaReferencePolicy || "MULTI_MODAL",
        styleReferenceImages: data.styleReferenceImages || null,
    };
}

/**
 * Build API request body for updating episode settings
 * Centralizes the logic for converting SettingsFormState to API request format
 */
/**
 * Build API request body for updating episode settings
 * Centralizes the logic for converting SettingsFormState to API request format
 */
function buildEpisodeUpdateBody(
    formState: SettingsFormState,
    seriesLocks?: Record<string, boolean> | null
): Record<string, unknown> {
    const narratorVoiceConfig: VoiceConfig | null = formState.narratorVoiceId
        ? { ...(formState.narratorVoiceConfig ?? {}), voiceId: formState.narratorVoiceId }
        : null;

    const legacyReferenceStrategy = (() => {
        if (formState.referenceInputMode === "MULTI_IMAGE") return "MULTI_REFERENCE";
        if (formState.singleImageSource === "SMART_GRID") return "SMART_GRID";
        if (formState.promptStrategy === "OMNI_REF") return "OMNI_REF";
        return "SINGLE_FRAME";
    })();

    const body: Record<string, unknown> = {
        aspectRatio: formState.aspectRatio,
        ttsModel: formState.ttsModel,
        representationType: formState.representationType,
        stylePreset: formState.stylePreset,
        styleDetail: formState.styleDetail,
        soraGenerationStyle: formState.soraGenerationStyle,
        globalNegativePrompt: formState.globalNegativePrompt,
        narratorVoiceConfig,
        narrationPreference: formState.narrationPreference,
        targetDuration: formState.targetDuration,
        skipConsistencyCheck: formState.skipConsistencyCheck,

        productionStrategy: formState.productionStrategy,
        referenceStrategy: legacyReferenceStrategy,
        styleReferenceImages: formState.styleReferenceImages,
    };

    // Add fields only if NOT locked
    if (!seriesLocks?.imageGenModel) {
        body.imageGenModel = formState.imageGenModel;
    }

    if (!seriesLocks?.videoModel) {
        body.videoModel = formState.videoModel;
    }
    if (!seriesLocks?.panelingStrategy) {
        body.panelingStrategy = formState.panelingStrategy;
    }

    // Construct videoGenerationConfig
    const videoConfig: Record<string, unknown> = {
        enableModelAudio: formState.enableModelAudio,
        transitionDuration: formState.transitionDuration,
        gridIncludeBlackFrame: formState.gridIncludeBlackFrame,
        promptStrategy: formState.promptStrategy,
        referenceInputMode: formState.referenceInputMode,
        singleImageSource: formState.singleImageSource,
        frameConstraintsPreference: formState.frameConstraintsPreference,
        mediaReferencePolicy: formState.mediaReferencePolicy,
    };

    if (!seriesLocks?.lockGenerationEngine) {
        videoConfig.generationEngine = formState.generationEngine;
    }

    // Also check for grid lock if it exists in the future
    if (seriesLocks && 'lockGridIncludeBlackFrame' in seriesLocks && seriesLocks.lockGridIncludeBlackFrame) {
        // If locked, we might want to exclude it too, but route.ts only explicitly checks lockGenerationEngine for now.
        // We'll leave it included unless we confirm it's validated strictly.
        // Based on check_series_locks.ts output, lockGridIncludeBlackFrame exists. 
        // But route.ts line 138 only checks lockGenerationEngine. 
        // Detailed check: route.ts validateProductionLocks only checks 3 things.
        // So we only exclude generationEngine from videoConfig.
    }

    body.videoGenerationConfig = videoConfig;

    return body;
}



export function useEpisodeSettings(episodeId: string) {
    const toast = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [episode, setEpisode] = useState<Episode | null>(null);
    const [seriesList, setSeriesList] = useState<Series[]>([]);
    const [formState, setFormState] = useState<SettingsFormState>(defaultFormState);
    const [originalValues, setOriginalValues] = useState<SettingsFormState>(defaultFormState);

    // Derived state for series locks
    const linkedSeries = episode?.seriesId ? seriesList.find(s => s.id === episode.seriesId) : null;
    const seriesLocks = parseProductionLocks(linkedSeries?.productionLocks as string | Record<string, unknown> | null | undefined);
    const styleLocks = parseStyleLocks(linkedSeries?.styleLocks);

    const hasChanges = JSON.stringify(formState) !== JSON.stringify(originalValues);

    // Fetch episode data and series list
    const refreshEpisode = useCallback(async (background = false) => {
        if (!background) setIsLoading(true);
        try {
            const [episodeResult, seriesResult] = await Promise.all([
                apiGet<Episode>(`/api/episodes/${episodeId}`),
                apiGet<Series[]>("/api/series"),
            ]);

            if (!episodeResult.success || !episodeResult.data) {
                throw new Error(episodeResult.error || "Failed to fetch episode");
            }
            const data = episodeResult.data;
            setEpisode(data);

            if (seriesResult.success && seriesResult.data) {
                setSeriesList(seriesResult.data);
            }

            const values = buildFormStateFromEpisode(data);

            setFormState(values);
            setOriginalValues(values);
        } catch {
            toast.error("加载剧集设置失败");
        } finally {
            if (!background) setIsLoading(false);
        }
    }, [episodeId, toast]);

    useEffect(() => {
        refreshEpisode();
    }, [refreshEpisode]);

    // Update a single field
    const updateField = useCallback(<K extends keyof SettingsFormState>(
        field: K,
        value: SettingsFormState[K]
    ) => {
        setFormState(prev => {
            const next: SettingsFormState = { ...prev, [field]: value };

            if (field === "referenceStrategy") {
                const ref = value as SettingsFormState["referenceStrategy"];
                if (ref === "MULTI_REFERENCE") {
                    next.promptStrategy = "OMNI_REF";
                    next.referenceInputMode = "MULTI_IMAGE";
                    next.singleImageSource = "RAW_FRAME";
                } else if (ref === "SMART_GRID") {
                    next.referenceInputMode = "SINGLE_IMAGE";
                    next.singleImageSource = "SMART_GRID";
                    if (next.promptStrategy !== "OMNI_REF") next.promptStrategy = "AUTO_TEMPLATE";
                } else if (ref === "OMNI_REF") {
                    next.promptStrategy = "OMNI_REF";
                    next.referenceInputMode = "SINGLE_IMAGE";
                    next.singleImageSource = "RAW_FRAME";
                } else {
                    next.promptStrategy = "AUTO_TEMPLATE";
                    next.referenceInputMode = "SINGLE_IMAGE";
                    next.singleImageSource = "RAW_FRAME";
                }
            }

            if (field === "promptStrategy" || field === "referenceInputMode" || field === "singleImageSource") {
                if (next.referenceInputMode === "MULTI_IMAGE") {
                    next.referenceStrategy = "MULTI_REFERENCE";
                } else if (next.singleImageSource === "SMART_GRID") {
                    next.referenceStrategy = "SMART_GRID";
                } else if (next.promptStrategy === "OMNI_REF") {
                    next.referenceStrategy = "OMNI_REF";
                } else {
                    next.referenceStrategy = "SINGLE_FRAME";
                }
            }

            return next;
        });
    }, []);

    // Sync series assets
    const syncSeries = useCallback(async (seriesIdOverride?: string | null): Promise<{ taskId?: string; charactersCreated?: number; charactersLinked?: number; baselinesSynced?: unknown[]; message?: string; } | null> => {
        const targetSeriesId = seriesIdOverride ?? episode?.seriesId;
        if (!targetSeriesId) {
            toast.error("剧集未关联系列");
            return null;
        }

        setIsSyncing(true);
        try {
            const result = await apiPost<{ taskId?: string; charactersCreated?: number; charactersLinked?: number; baselinesSynced?: unknown[]; message?: string }>(
                `/api/episodes/${episodeId}/sync-series`,
                {}
            );

            if (!result.success) {
                throw new Error(result.error || result.data?.message || "同步失败");
            }

            const syncResult = result.data;
            if (!syncResult) {
                throw new Error("同步失败：未收到有效响应");
            }

            // The API now returns a task ID (async approach)
            // Show a different message and refresh in background
            if (syncResult.taskId) {
                toast.success("同步任务已启动，稍后将在后台完成");

                // Refresh episode data after a brief delay to pick up changes
                setTimeout(() => {
                    refreshEpisode(true);
                }, 2000);

                return syncResult;
            }

            // Legacy synchronous response (if API still supports it)
            // Refresh episode data
            const episodeResult = await apiGet<Episode>(`/api/episodes/${episodeId}`);
            if (episodeResult.success && episodeResult.data) {
                const updatedEpisode = episodeResult.data;
                setEpisode(updatedEpisode);

                // Update form state with synced values
                const values = buildFormStateFromEpisode(updatedEpisode);
                setFormState(values);
                setOriginalValues(values);
            }

            const syncedCount = (syncResult.charactersCreated || 0) + (syncResult.charactersLinked || 0);
            const baselineCount = syncResult.baselinesSynced?.length || 0;
            toast.success(`同步完成：${syncedCount} 个角色，${baselineCount} 项设置`);

            return syncResult;
        } catch (err) {
            const msg = err instanceof Error ? err.message : "同步失败";
            toast.error(msg);
            return null;
        } finally {
            setIsSyncing(false);
        }
    }, [episode?.seriesId, episodeId, toast, refreshEpisode]);

    // Link/unlink series
    const updateSeriesLink = useCallback(async (seriesId: string | null, episodeNumber?: number) => {
        setIsSaving(true);
        try {
            const result = await apiPatch<Episode>(`/api/episodes/${episodeId}`, {
                seriesId: seriesId || null,
                episodeNumber: seriesId ? (episodeNumber ?? episode?.episodeNumber ?? 1) : null,
            });

            if (!result.success) {
                throw new Error(result.error || "Failed to update series link");
            }

            const updated = result.data;
            if (!updated) {
                throw new Error("Failed to update series link: no data returned");
            }
            setEpisode(updated);

            if (seriesId) {
                toast.success("已关联系列");
            } else {
                toast.success("已取消关联");
            }
        } catch {
            toast.error("更新系列关联失败");
        } finally {
            setIsSaving(false);
        }
    }, [episode?.episodeNumber, episodeId, toast]);

    // Save settings
    const save = useCallback(async () => {
        setIsSaving(true);
        try {
            const requestBody = buildEpisodeUpdateBody(formState, seriesLocks as Record<string, boolean> | null);

            const result = await apiPatch<Episode>(`/api/episodes/${episodeId}`, requestBody);

            if (!result.success) {
                throw new Error(result.error || "Failed to save settings");
            }

            const updated = result.data;
            if (!updated) {
                throw new Error("Failed to save settings: no data returned");
            }
            setEpisode(updated);
            setOriginalValues({ ...formState });
            toast.success("设置已保存");
        } catch {
            toast.error("保存设置失败");
        } finally {
            setIsSaving(false);
        }
    }, [formState, seriesLocks, episodeId, toast]);

    // Discard changes
    const discard = useCallback(() => {
        setFormState({ ...originalValues });
    }, [originalValues]);

    return {
        episode,

        seriesList,
        linkedSeries,
        seriesLocks,
        styleLocks,
        isLoading,
        isSaving,
        isSyncing,
        hasChanges,
        formState,
        updateField,
        save,
        discard,
        syncSeries,
        updateSeriesLink,
        refreshEpisode,
    };
}

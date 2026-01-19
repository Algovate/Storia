"use client";

import { useState, useEffect, useCallback } from "react";
import { useToast } from "@/components/ui";
import type { Episode, VoiceConfig, Series } from "@/types/episode";
import type { RepresentationType } from "@/lib/style/profiles";
import { getSingleClipMode, DEFAULT_SINGLE_CLIP_MODE } from "@/lib/video/utils/videoConfigUtils";

export interface SettingsFormState {
    aspectRatio: string;
    videoModel: string;
    ttsModel: string;
    representationType: RepresentationType;
    stylePreset: string | null;
    styleDetail: string;
    soraGenerationStyle: string | null;
    globalNegativePrompt: string;
    narratorVoiceId: string;
    enableModelAudio: boolean;
    narrationPreference: "auto" | "low" | "none";
    imageGenModel: string;
    imageEditModel: string;
    skipConsistencyCheck: boolean;
    audioDirectorAutoGenerateBgm: boolean;
    transitionDuration: number;
    targetDuration: number;
    sandiaoMode: boolean;
    productionStrategy: string;
    referenceStrategy: string;
    singleClipMode: boolean;
}

const defaultFormState: SettingsFormState = {
    aspectRatio: "16:9",
    videoModel: "volcengine-seedance-1-0-pro",
    ttsModel: "volcengine",
    representationType: "comic",
    stylePreset: null,
    styleDetail: "",
    soraGenerationStyle: "NARRATIVE_CINEMA",
    globalNegativePrompt: "",
    narratorVoiceId: "",
    enableModelAudio: true,
    narrationPreference: "auto",
    imageGenModel: "doubao",
    imageEditModel: "doubao-seededit-3-0-i2i",
    skipConsistencyCheck: true,
    audioDirectorAutoGenerateBgm: true,
    transitionDuration: 0.35,
    targetDuration: 90,
    sandiaoMode: false,
    productionStrategy: "cost-saving",
    referenceStrategy: "SINGLE_FRAME",
    singleClipMode: DEFAULT_SINGLE_CLIP_MODE,
};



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
    const seriesLocks = (() => {
        if (!linkedSeries?.productionLocks) return {};
        try {
            return typeof linkedSeries.productionLocks === "string"
                ? JSON.parse(linkedSeries.productionLocks)
                : linkedSeries.productionLocks;
        } catch {
            return {};
        }
    })();

    const hasChanges = JSON.stringify(formState) !== JSON.stringify(originalValues);

    // Fetch episode data and series list
    const refreshEpisode = useCallback(async (background = false) => {
        if (!background) setIsLoading(true);
        try {
            const [episodeRes, seriesRes] = await Promise.all([
                fetch(`/api/episodes/${episodeId}`),
                fetch("/api/series"),
            ]);

            if (!episodeRes.ok) throw new Error("Failed to fetch episode");
            const data = await episodeRes.json();
            setEpisode(data);

            if (seriesRes.ok) {
                const seriesData = await seriesRes.json();
                setSeriesList(seriesData);
            }

            const values: SettingsFormState = {
                aspectRatio: data.aspectRatio || "16:9",
                videoModel: data.videoModel || "seedance-1-0-pro",
                ttsModel: data.ttsModel || "volcengine",
                representationType: data.representationType || "comic",
                stylePreset: data.stylePreset || null,
                styleDetail: data.styleDetail || "",
                soraGenerationStyle: data.soraGenerationStyle || null,
                globalNegativePrompt: data.globalNegativePrompt || "",
                narratorVoiceId: data.narratorVoiceConfig?.voiceId || "",
                enableModelAudio: data.videoGenerationConfig?.enableModelAudio ?? true,
                transitionDuration: data.videoGenerationConfig?.transitionDuration ?? 0.35,
                singleClipMode: getSingleClipMode(data.videoGenerationConfig),
                targetDuration: data.targetDuration || 90,
                narrationPreference: ["auto", "low", "none"].includes(data.narrationPreference)
                    ? data.narrationPreference : "auto",
                imageGenModel: data.imageGenModel || "doubao",
                imageEditModel: data.imageEditModel || "doubao-seededit-3-0-i2i",
                skipConsistencyCheck: data.skipConsistencyCheck ?? true,
                audioDirectorAutoGenerateBgm: data.audioDirectorAutoGenerateBgm ?? true,
                sandiaoMode: data.sandiaoMode ?? false,
                productionStrategy: data.productionStrategy || "cost-saving",
                referenceStrategy: data.referenceStrategy || "SINGLE_FRAME",
            };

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
        setFormState(prev => ({ ...prev, [field]: value }));
    }, []);

    // Sync series assets
    const syncSeries = useCallback(async (seriesIdOverride?: string | null) => {
        const targetSeriesId = seriesIdOverride ?? episode?.seriesId;
        if (!targetSeriesId) {
            toast.error("剧集未关联系列");
            return null;
        }

        setIsSyncing(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/sync-series`, {
                method: "POST",
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.message || "同步失败");
            }

            const result = await res.json();

            // The API now returns a task ID (async approach)
            // Show a different message and refresh in background
            if (result.taskId) {
                toast.success("同步任务已启动，稍后将在后台完成");

                // Refresh episode data after a brief delay to pick up changes
                setTimeout(() => {
                    refreshEpisode(true);
                }, 2000);

                return result;
            }

            // Legacy synchronous response (if API still supports it)
            // Refresh episode data
            const episodeRes = await fetch(`/api/episodes/${episodeId}`);
            if (episodeRes.ok) {
                const updatedEpisode = await episodeRes.json();
                setEpisode(updatedEpisode);

                // Update form state with synced values
                const values: SettingsFormState = {
                    aspectRatio: updatedEpisode.aspectRatio || "16:9",
                    videoModel: updatedEpisode.videoModel || "seedance-1-0-pro",
                    ttsModel: updatedEpisode.ttsModel || "volcengine",
                    representationType: updatedEpisode.representationType || "comic",
                    stylePreset: updatedEpisode.stylePreset || null,
                    styleDetail: updatedEpisode.styleDetail || "",
                    soraGenerationStyle: updatedEpisode.soraGenerationStyle || null,
                    globalNegativePrompt: updatedEpisode.globalNegativePrompt || "",
                    narratorVoiceId: updatedEpisode.narratorVoiceConfig?.voiceId || "",
                    enableModelAudio: updatedEpisode.videoGenerationConfig?.enableModelAudio ?? true,
                    transitionDuration: updatedEpisode.videoGenerationConfig?.transitionDuration ?? 0.35,
                    singleClipMode: getSingleClipMode(updatedEpisode.videoGenerationConfig),
                    targetDuration: updatedEpisode.targetDuration || 90,
                    narrationPreference: ["auto", "low", "none"].includes(updatedEpisode.narrationPreference)
                        ? updatedEpisode.narrationPreference : "auto",
                    imageGenModel: updatedEpisode.imageGenModel || "doubao",
                    imageEditModel: updatedEpisode.imageEditModel || "doubao-seededit-3-0-i2i",
                    skipConsistencyCheck: updatedEpisode.skipConsistencyCheck ?? true,
                    audioDirectorAutoGenerateBgm: updatedEpisode.audioDirectorAutoGenerateBgm ?? true,
                    sandiaoMode: updatedEpisode.sandiaoMode ?? false,
                    productionStrategy: updatedEpisode.productionStrategy || "cost-saving",
                    referenceStrategy: updatedEpisode.referenceStrategy || "SINGLE_FRAME",
                };
                setFormState(values);
                setOriginalValues(values);
            }

            const syncedCount = (result.charactersCreated || 0) + (result.charactersLinked || 0);
            const baselineCount = result.baselinesSynced?.length || 0;
            toast.success(`同步完成：${syncedCount} 个角色，${baselineCount} 项设置`);

            return result;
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
            const res = await fetch(`/api/episodes/${episodeId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    seriesId: seriesId || null,
                    episodeNumber: seriesId ? (episodeNumber ?? episode?.episodeNumber ?? 1) : null,
                }),
            });

            if (!res.ok) throw new Error("Failed to update series link");

            const updated = await res.json();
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
            const narratorVoiceConfig: VoiceConfig | null = formState.narratorVoiceId
                ? { voiceId: formState.narratorVoiceId, timbre: "thick", speed: "normal", emotionVariation: false }
                : null;

            const res = await fetch(`/api/episodes/${episodeId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    aspectRatio: formState.aspectRatio,
                    videoModel: formState.videoModel,
                    ttsModel: formState.ttsModel,
                    representationType: formState.representationType,
                    stylePreset: formState.stylePreset,
                    styleDetail: formState.styleDetail,
                    soraGenerationStyle: formState.soraGenerationStyle,
                    imageGenModel: formState.imageGenModel,
                    globalNegativePrompt: formState.globalNegativePrompt,
                    narratorVoiceConfig,
                    narrationPreference: formState.narrationPreference,
                    videoGenerationConfig: {
                        enableModelAudio: formState.enableModelAudio,
                        transitionDuration: formState.transitionDuration,
                        singleClipMode: formState.singleClipMode,
                    },
                    targetDuration: formState.targetDuration,
                    skipConsistencyCheck: formState.skipConsistencyCheck,

                    audioDirectorAutoGenerateBgm: formState.audioDirectorAutoGenerateBgm,
                    productionStrategy: formState.productionStrategy,
                    referenceStrategy: formState.referenceStrategy,
                }),
            });

            if (!res.ok) throw new Error("Failed to save settings");

            const updated = await res.json();
            setEpisode(updated);
            setOriginalValues({ ...formState });
            toast.success("设置已保存");
        } catch {
            toast.error("保存设置失败");
        } finally {
            setIsSaving(false);
        }
    }, [formState, episodeId, toast]);

    // Discard changes
    const discard = useCallback(() => {
        setFormState({ ...originalValues });
    }, [originalValues]);

    return {
        episode,

        seriesList,
        linkedSeries,
        seriesLocks,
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

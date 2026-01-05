"use client";

import { useState, useEffect, useCallback } from "react";
import { useToast } from "@/components/ui";
import type { Project, VoiceConfig, Series } from "@/types/project";
import type { RepresentationType } from "@/lib/styleProfiles";

export interface SettingsFormState {
    aspectRatio: string;
    videoModel: string;
    ttsModel: string;
    representationType: RepresentationType;
    stylePreset: string | null;
    styleDetail: string;
    globalNegativePrompt: string;
    narratorVoiceId: string;
    enableModelAudio: boolean;
    narrationPreference: "auto" | "low" | "none";
    imageGenModel: string;
    skipConsistencyCheck: boolean;
    audioDirectorAutoGenerateBgm: boolean;
}

const defaultFormState: SettingsFormState = {
    aspectRatio: "16:9",
    videoModel: "volcengine-seedance",
    ttsModel: "volcengine",
    representationType: "comic",
    stylePreset: null,
    styleDetail: "",
    globalNegativePrompt: "",
    narratorVoiceId: "",
    enableModelAudio: true,
    narrationPreference: "auto",
    imageGenModel: "gemini",
    skipConsistencyCheck: true,
    audioDirectorAutoGenerateBgm: true,
};



export function useProjectSettings(projectId: string) {
    const toast = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [project, setProject] = useState<Project | null>(null);
    const [seriesList, setSeriesList] = useState<Series[]>([]);
    const [formState, setFormState] = useState<SettingsFormState>(defaultFormState);
    const [originalValues, setOriginalValues] = useState<SettingsFormState>(defaultFormState);

    // Derived state for series locks
    const linkedSeries = project?.seriesId ? seriesList.find(s => s.id === project.seriesId) : null;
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

    // Fetch project data and series list
    const refreshProject = useCallback(async (background = false) => {
        if (!background) setIsLoading(true);
        try {
            const [projectRes, seriesRes] = await Promise.all([
                fetch(`/api/projects/${projectId}`),
                fetch("/api/series"),
            ]);

            if (!projectRes.ok) throw new Error("Failed to fetch project");
            const data = await projectRes.json();
            setProject(data);

            if (seriesRes.ok) {
                const seriesData = await seriesRes.json();
                setSeriesList(seriesData);
            }

            const values: SettingsFormState = {
                aspectRatio: data.aspectRatio || "16:9",
                videoModel: data.videoModel || "volcengine-seedance",
                ttsModel: data.ttsModel || "volcengine",
                representationType: data.representationType || "comic",
                stylePreset: data.stylePreset || null,
                styleDetail: data.styleDetail || "",
                globalNegativePrompt: data.globalNegativePrompt || "",
                narratorVoiceId: data.narratorVoiceConfig?.voiceId || "",
                enableModelAudio: data.videoGenerationConfig?.enableModelAudio ?? true,
                narrationPreference: ["auto", "low", "none"].includes(data.narrationPreference)
                    ? data.narrationPreference : "auto",
                imageGenModel: data.imageGenModel || "gemini",
                skipConsistencyCheck: data.skipConsistencyCheck ?? true,
                audioDirectorAutoGenerateBgm: data.audioDirectorAutoGenerateBgm ?? true,
            };

            setFormState(values);
            setOriginalValues(values);
        } catch {
            toast.error("加载项目设置失败");
        } finally {
            if (!background) setIsLoading(false);
        }
    }, [projectId, toast]);

    useEffect(() => {
        refreshProject();
    }, [refreshProject]);

    // Update a single field
    const updateField = useCallback(<K extends keyof SettingsFormState>(
        field: K,
        value: SettingsFormState[K]
    ) => {
        setFormState(prev => ({ ...prev, [field]: value }));
    }, []);

    // Sync series assets
    const syncSeries = useCallback(async () => {
        if (!project?.seriesId) {
            toast.error("项目未关联系列");
            return null;
        }

        setIsSyncing(true);
        try {
            const res = await fetch(`/api/projects/${projectId}/sync-series`, {
                method: "POST",
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.message || "同步失败");
            }

            const result = await res.json();

            // Refresh project data
            const projectRes = await fetch(`/api/projects/${projectId}`);
            if (projectRes.ok) {
                const updatedProject = await projectRes.json();
                setProject(updatedProject);

                // Update form state with synced values
                const values: SettingsFormState = {
                    aspectRatio: updatedProject.aspectRatio || "16:9",
                    videoModel: updatedProject.videoModel || "volcengine-seedance",
                    ttsModel: updatedProject.ttsModel || "volcengine",
                    representationType: updatedProject.representationType || "comic",
                    stylePreset: updatedProject.stylePreset || null,
                    styleDetail: updatedProject.styleDetail || "",
                    globalNegativePrompt: updatedProject.globalNegativePrompt || "",
                    narratorVoiceId: updatedProject.narratorVoiceConfig?.voiceId || "",
                    enableModelAudio: updatedProject.videoGenerationConfig?.enableModelAudio ?? true,
                    narrationPreference: ["auto", "low", "none"].includes(updatedProject.narrationPreference)
                        ? updatedProject.narrationPreference : "auto",
                    imageGenModel: updatedProject.imageGenModel || "gemini",
                    skipConsistencyCheck: updatedProject.skipConsistencyCheck ?? true,
                    audioDirectorAutoGenerateBgm: updatedProject.audioDirectorAutoGenerateBgm ?? true,
                };
                setFormState(values);
                setOriginalValues(values);
            }

            const syncedCount = result.charactersCreated + result.charactersLinked;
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
    }, [project?.seriesId, projectId, toast]);

    // Link/unlink series
    const updateSeriesLink = useCallback(async (seriesId: string | null, episodeNumber?: number) => {
        setIsSaving(true);
        try {
            const res = await fetch(`/api/projects/${projectId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    seriesId: seriesId || null,
                    episodeNumber: seriesId ? (episodeNumber || 1) : null,
                }),
            });

            if (!res.ok) throw new Error("Failed to update series link");

            const updated = await res.json();
            setProject(updated);

            // If linking to a series, we should immediately check if we need to sync locks
            if (seriesId) {
                // We re-fetch series list just in case, but usually it's static in this view
                const series = seriesList.find(s => s.id === seriesId);
                if (series?.productionLocks) {
                    // Ideally we sync series to force locks
                    await syncSeries();
                } else {
                    toast.success("已关联系列");
                }
            } else {
                toast.success("已取消关联");
            }
        } catch {
            toast.error("更新系列关联失败");
        } finally {
            setIsSaving(false);
        }
    }, [projectId, toast, syncSeries, seriesList]);

    // Save settings
    const save = useCallback(async () => {
        setIsSaving(true);
        try {
            const narratorVoiceConfig: VoiceConfig | null = formState.narratorVoiceId
                ? { voiceId: formState.narratorVoiceId, timbre: "thick", speed: "normal", emotionVariation: false }
                : null;

            const res = await fetch(`/api/projects/${projectId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    aspectRatio: formState.aspectRatio,
                    videoModel: formState.videoModel,
                    ttsModel: formState.ttsModel,
                    representationType: formState.representationType,
                    stylePreset: formState.stylePreset,
                    styleDetail: formState.styleDetail,
                    imageGenModel: formState.imageGenModel,
                    globalNegativePrompt: formState.globalNegativePrompt,
                    narratorVoiceConfig,
                    narrationPreference: formState.narrationPreference,
                    videoGenerationConfig: { enableModelAudio: formState.enableModelAudio },
                    skipConsistencyCheck: formState.skipConsistencyCheck,
                    audioDirectorAutoGenerateBgm: formState.audioDirectorAutoGenerateBgm,
                }),
            });

            if (!res.ok) throw new Error("Failed to save settings");

            const updated = await res.json();
            setProject(updated);
            setOriginalValues({ ...formState });
            toast.success("设置已保存");
        } catch {
            toast.error("保存设置失败");
        } finally {
            setIsSaving(false);
        }
    }, [formState, projectId, toast]);

    // Discard changes
    const discard = useCallback(() => {
        setFormState({ ...originalValues });
    }, [originalValues]);

    return {
        project,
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
        refreshProject,
    };
}

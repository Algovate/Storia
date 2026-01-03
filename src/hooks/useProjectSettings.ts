"use client";

import { useState, useEffect, useCallback } from "react";
import { useToast } from "@/components/ui";
import type { Project, VoiceConfig } from "@/types/project";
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
    const [project, setProject] = useState<Project | null>(null);
    const [formState, setFormState] = useState<SettingsFormState>(defaultFormState);
    const [originalValues, setOriginalValues] = useState<SettingsFormState>(defaultFormState);

    const hasChanges = JSON.stringify(formState) !== JSON.stringify(originalValues);

    // Fetch project data
    useEffect(() => {
        async function fetchProject() {
            try {
                const res = await fetch(`/api/projects/${projectId}`);
                if (!res.ok) throw new Error("Failed to fetch project");
                const data = await res.json();
                setProject(data);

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
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId, toast]);

    // Update a single field
    const updateField = useCallback(<K extends keyof SettingsFormState>(
        field: K,
        value: SettingsFormState[K]
    ) => {
        setFormState(prev => ({ ...prev, [field]: value }));
    }, []);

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
        isLoading,
        isSaving,
        hasChanges,
        formState,
        updateField,
        save,
        discard,
    };
}

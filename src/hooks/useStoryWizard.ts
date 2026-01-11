"use client";

import { useState, useCallback } from "react";
import type { AnalyzedCharacter, AnalyzedScene, AnalyzedPanel } from "@/lib/ai/story/types";
import type { ScriptBeat } from "@/types/script";

export type WizardStep = 1 | 2 | 3 | 4;

export interface WizardState {
    currentStep: WizardStep;
    storyText: string;
    characters: AnalyzedCharacter[];
    beats: ScriptBeat[];
    scenes: AnalyzedScene[];
    // Loading states per step
    isAnalyzingCharacters: boolean;
    isGeneratingBeats: boolean;
    isSplittingScenes: boolean;
    isGeneratingPanels: boolean;
    // Error states
    error: string | null;
}

const initialState: WizardState = {
    currentStep: 1,
    storyText: "",
    characters: [],
    beats: [],
    scenes: [],
    isAnalyzingCharacters: false,
    isGeneratingBeats: false,
    isSplittingScenes: false,
    isGeneratingPanels: false,
    error: null,
};

export function useStoryWizard(episodeId: string) {
    const [state, setState] = useState<WizardState>(initialState);

    const setStoryText = useCallback((text: string) => {
        setState((prev) => ({ ...prev, storyText: text }));
    }, []);

    const setCharacters = useCallback((characters: AnalyzedCharacter[]) => {
        setState((prev) => ({ ...prev, characters }));
    }, []);

    const setBeats = useCallback((beats: ScriptBeat[]) => {
        setState((prev) => ({ ...prev, beats }));
    }, []);

    const setScenes = useCallback((scenes: AnalyzedScene[]) => {
        setState((prev) => ({ ...prev, scenes }));
    }, []);

    const setError = useCallback((error: string | null) => {
        setState((prev) => ({ ...prev, error }));
    }, []);

    const goToStep = useCallback((step: WizardStep) => {
        setState((prev) => ({ ...prev, currentStep: step, error: null }));
    }, []);

    const nextStep = useCallback(() => {
        setState((prev) => {
            if (prev.currentStep < 4) {
                return { ...prev, currentStep: (prev.currentStep + 1) as WizardStep, error: null };
            }
            return prev;
        });
    }, []);

    const prevStep = useCallback(() => {
        setState((prev) => {
            if (prev.currentStep > 1) {
                return { ...prev, currentStep: (prev.currentStep - 1) as WizardStep, error: null };
            }
            return prev;
        });
    }, []);

    // Step 1: Analyze Characters
    const analyzeCharacters = useCallback(async () => {
        if (!state.storyText.trim()) {
            setError("请先输入故事内容");
            return;
        }
        setState((prev) => ({ ...prev, isAnalyzingCharacters: true, error: null }));
        try {
            const res = await fetch(`/api/episodes/${episodeId}/wizard/analyze-characters`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ storyText: state.storyText }),
            });
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "角色分析失败");
            }
            const data = await res.json();
            setState((prev) => ({
                ...prev,
                characters: data.characters || [],
                isAnalyzingCharacters: false,
            }));
        } catch (e) {
            setState((prev) => ({
                ...prev,
                isAnalyzingCharacters: false,
                error: (e as Error).message,
            }));
        }
    }, [state.storyText, episodeId, setError]);

    // Step 2: Generate Beats
    const generateBeats = useCallback(async () => {
        setState((prev) => ({ ...prev, isGeneratingBeats: true, error: null }));
        try {
            const res = await fetch(`/api/episodes/${episodeId}/wizard/generate-beats`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    storyText: state.storyText,
                    characters: state.characters,
                }),
            });
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "节拍生成失败");
            }
            const data = await res.json();
            setState((prev) => ({
                ...prev,
                beats: data.beats || [],
                isGeneratingBeats: false,
            }));
        } catch (e) {
            setState((prev) => ({
                ...prev,
                isGeneratingBeats: false,
                error: (e as Error).message,
            }));
        }
    }, [state.storyText, state.characters, episodeId]);

    // Step 3: Split Scenes
    const splitScenes = useCallback(async () => {
        setState((prev) => ({ ...prev, isSplittingScenes: true, error: null }));
        try {
            const res = await fetch(`/api/episodes/${episodeId}/wizard/split-scenes`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    storyText: state.storyText,
                    characters: state.characters,
                    beats: state.beats,
                }),
            });
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "场景拆分失败");
            }
            const data = await res.json();
            setState((prev) => ({
                ...prev,
                scenes: data.scenes || [],
                isSplittingScenes: false,
            }));
        } catch (e) {
            setState((prev) => ({
                ...prev,
                isSplittingScenes: false,
                error: (e as Error).message,
            }));
        }
    }, [state.storyText, state.characters, state.beats, episodeId]);

    // Step 4: Generate Panels (triggers async task, returns taskId)
    const generatePanels = useCallback(async (sceneIndices?: number[]): Promise<string | null> => {
        setState((prev) => ({ ...prev, isGeneratingPanels: true, error: null }));
        try {
            const scenesToGenerate = sceneIndices
                ? sceneIndices.map((i) => state.scenes[i])
                : state.scenes;

            const res = await fetch(`/api/episodes/${episodeId}/wizard/generate-panels`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    storyText: state.storyText,
                    characters: state.characters,
                    beats: state.beats,
                    scenes: scenesToGenerate,
                }),
            });
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "分镜生成失败");
            }
            const data = await res.json();
            setState((prev) => ({ ...prev, isGeneratingPanels: false }));
            return data.taskId || null;
        } catch (e) {
            setState((prev) => ({
                ...prev,
                isGeneratingPanels: false,
                error: (e as Error).message,
            }));
            return null;
        }
    }, [state.scenes, state.characters, episodeId]);

    return {
        ...state,
        setStoryText,
        setCharacters,
        setBeats,
        setScenes,
        setError,
        goToStep,
        nextStep,
        prevStep,
        analyzeCharacters,
        generateBeats,
        splitScenes,
        generatePanels,
    };
}

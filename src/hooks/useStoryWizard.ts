"use client";

import { useState, useCallback, useEffect } from "react";
import type { AnalyzedCharacter, AnalyzedScene } from "@/lib/ai/story/types";
import type { ScriptBeat } from "@/types/script";
import * as wizardApi from "@/lib/wizard/wizardApiClient";
import { apiGet } from "@/lib/utils/apiClient";

export type WizardStep = 1 | 2 | 3 | 4;

/**
 * State structure for the story wizard
 */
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

/**
 * Custom hook for managing story wizard state and operations
 * 
 * This hook orchestrates the multi-step wizard flow for importing and analyzing
 * story content, including character analysis, beat generation, scene splitting,
 * and panel generation.
 * 
 * @param episodeId - The episode ID for which the wizard is running
 * @returns Wizard state and action methods
 * 
 * @example
 * ```tsx
 * const wizard = useStoryWizard(episodeId);
 * 
 * // Analyze characters from story text
 * await wizard.analyzeCharacters();
 * 
 * // Navigate between steps
 * wizard.nextStep();
 * wizard.prevStep();
 * ```
 */
export function useStoryWizard(episodeId: string) {
    const [state, setState] = useState<WizardState>(initialState);

    // Fetch initial story data
    useEffect(() => {
        const fetchEpisodeData = async () => {
            try {
                const result = await apiGet<{
                    story?: { rawText?: string; scriptText?: string };
                    title?: string;
                    description?: string;
                }>(`/api/episodes/${episodeId}`);

                if (result.success && result.data) {
                    const data = result.data;
                    console.log("[StoryWizard] Fetched episode data:", data);

                    // Try to finding story content from various sources
                    let content = "";

                    // 1. Try Story model (raw script content) if available
                    if (data?.story?.rawText || data?.story?.scriptText) {
                        content = data.story.rawText || data.story.scriptText || "";
                    }
                    // 2. Fallback to Episode title/description
                    else if (data?.title || data?.description) {
                        content = [data.title, data.description].filter(Boolean).join("\n\n");
                    }

                    if (content) {
                        setState(prev => ({
                            ...prev,
                            storyText: prev.storyText || content
                        }));
                    }
                }
            } catch (error) {
                console.error("Failed to fetch episode data:", error);
            }
        };

        fetchEpisodeData();
    }, [episodeId]);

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

    /**
     * Analyzes characters from the current story text
     * Updates the characters state on success
     */
    const analyzeCharacters = useCallback(async () => {
        if (!state.storyText.trim()) {
            setError("请先输入故事内容");
            return;
        }
        setState((prev) => ({ ...prev, isAnalyzingCharacters: true, error: null }));
        try {
            const characters = await wizardApi.analyzeCharacters(episodeId, state.storyText);
            setState((prev) => ({
                ...prev,
                characters,
                isAnalyzingCharacters: false,
            }));
        } catch (error) {
            setState((prev) => ({
                ...prev,
                isAnalyzingCharacters: false,
                error: error instanceof wizardApi.WizardApiError ? error.message : "角色分析失败",
            }));
        }
    }, [episodeId, state.storyText, setError]);

    /**
     * Generates story beats from the current story text and characters
     * Updates the beats state on success
     */
    const generateBeats = useCallback(async () => {
        setState((prev) => ({ ...prev, isGeneratingBeats: true, error: null }));
        try {
            const beats = await wizardApi.generateBeats(
                episodeId,
                state.storyText,
                state.characters.length > 0 ? state.characters : undefined
            );
            setState((prev) => ({
                ...prev,
                beats,
                isGeneratingBeats: false,
            }));
        } catch (error) {
            setState((prev) => ({
                ...prev,
                isGeneratingBeats: false,
                error: error instanceof wizardApi.WizardApiError ? error.message : "节拍生成失败",
            }));
        }
    }, [episodeId, state.storyText, state.characters]);

    /**
     * Splits the story into scenes based on current context
     * Updates the scenes state on success
     */
    const splitScenes = useCallback(async () => {
        setState((prev) => ({ ...prev, isSplittingScenes: true, error: null }));
        try {
            const scenes = await wizardApi.splitScenes(
                episodeId,
                state.storyText,
                state.characters.length > 0 ? state.characters : undefined,
                state.beats.length > 0 ? state.beats : undefined
            );
            setState((prev) => ({
                ...prev,
                scenes,
                isSplittingScenes: false,
            }));
        } catch (error) {
            setState((prev) => ({
                ...prev,
                isSplittingScenes: false,
                error: error instanceof wizardApi.WizardApiError ? error.message : "场景拆分失败",
            }));
        }
    }, [episodeId, state.storyText, state.characters, state.beats]);

    /**
     * Generates panels from scenes (synchronous parse & save)
     * 
     * @param sceneIndices - Optional array of scene indices to generate panels for.
     *                       If not provided, generates panels for all scenes.
     * @returns Promise resolving to success boolean
     */
    const generatePanels = useCallback(async (sceneIndices?: number[]): Promise<boolean> => {
        setState((prev) => ({ ...prev, isGeneratingPanels: true, error: null }));
        try {
            const scenesToGenerate = sceneIndices
                ? sceneIndices.map((i) => state.scenes[i])
                : state.scenes;

            const success = await wizardApi.generatePanels(episodeId, {
                storyText: state.storyText,
                characters: state.characters,
                beats: state.beats,
                scenes: scenesToGenerate,
            });

            setState((prev) => ({ ...prev, isGeneratingPanels: false }));
            return success;
        } catch (error) {
            setState((prev) => ({
                ...prev,
                isGeneratingPanels: false,
                error: error instanceof wizardApi.WizardApiError ? error.message : "分镜生成失败",
            }));
            return false;
        }
    }, [episodeId, state.storyText, state.characters, state.beats, state.scenes]);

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

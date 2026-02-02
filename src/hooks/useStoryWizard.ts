"use client";

import { useState, useCallback, useEffect } from "react";
import type { AnalyzedCharacter, AnalyzedScene, AnalyzedLocation, AnalyzedItem } from "@/lib/ai/story/types";
import * as wizardApi from "@/lib/wizard/wizardApiClient";
import { apiGet } from "@/lib/utils/apiClient";

export type WizardStep = 1 | 2 | 3;

/**
 * State structure for the story wizard
 */
export interface WizardState {
    currentStep: WizardStep;
    storyText: string;
    characterHints: string[];
    storySummary?: string; // Generated story summary/outline from scene splitting (not a full script)
    // Resource states
    characters: AnalyzedCharacter[];
    locations: AnalyzedLocation[];
    items: AnalyzedItem[];
    scenes: AnalyzedScene[];
    // Loading states per step
    isAnalyzingResources: boolean;
    isSplittingScenes: boolean;
    isGeneratingPanels: boolean;
    // Error states
    error: string | null;
    errorCode: string | null;
}

const initialState: WizardState = {
    currentStep: 1,
    storyText: "",
    characterHints: [],
    storySummary: undefined,
    characters: [],
    locations: [],
    items: [],
    scenes: [],
    isAnalyzingResources: false,
    isSplittingScenes: false,
    isGeneratingPanels: false,
    error: null,
    errorCode: null,
};

/**
 * Custom hook for managing story wizard state and operations
 * 
 * This hook orchestrates the multi-step wizard flow for importing and analyzing
 * story content, including resource analysis (characters, locations, items),
 * scene splitting, and panel generation.
 * 
 * @param episodeId - The episode ID for which the wizard is running
 * @returns Wizard state and action methods
 */
export function useStoryWizard(episodeId: string) {
    const [state, setState] = useState<WizardState>(initialState);

    // Fetch initial story data
    useEffect(() => {
        const fetchEpisodeData = async () => {
            try {
                const result = await apiGet<{
                    story?: { rawText?: string; storySummary?: string };
                    title?: string;
                    description?: string;
                }>(`/api/episodes/${episodeId}`);

                if (result.success && result.data) {
                    const data = result.data;
                    console.log("[StoryWizard] Fetched episode data:", data);

                    // Try to finding story content from various sources
                    let content = "";

                    // 1. Try Story model (raw story content) if available
                    if (data?.story?.rawText || data?.story?.storySummary) {
                        content = data.story.rawText || data.story.storySummary || "";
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

    const setCharacterHints = useCallback((hints: string[]) => {
        setState((prev) => ({ ...prev, characterHints: hints }));
    }, []);

    const setCharacters = useCallback((characters: AnalyzedCharacter[]) => {
        setState((prev) => ({ ...prev, characters }));
    }, []);

    const setLocations = useCallback((locations: AnalyzedLocation[]) => {
        setState((prev) => ({ ...prev, locations }));
    }, []);

    const setItems = useCallback((items: AnalyzedItem[]) => {
        setState((prev) => ({ ...prev, items }));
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
            if (prev.currentStep < 3) {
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
     * Analyzes resources (characters, locations, items) from the current story text
     * Updates all resource states on success
     */
    const analyzeResources = useCallback(async () => {
        if (!state.storyText.trim()) {
            setError("请先输入故事内容");
            return;
        }
        setState((prev) => ({ ...prev, isAnalyzingResources: true, error: null }));
        try {
            const result = await wizardApi.analyzeResources(
                episodeId,
                state.storyText,
                state.characterHints.length > 0 ? state.characterHints : undefined
            );
            setState((prev) => ({
                ...prev,
                characters: result.characters,
                locations: result.locations,
                items: result.items,
                isAnalyzingResources: false,
            }));
        } catch (error) {
            setState((prev) => ({
                ...prev,
                isAnalyzingResources: false,
                error: error instanceof wizardApi.WizardApiError ? error.message : "资源分析失败",
                errorCode: error instanceof wizardApi.WizardApiError ? error.code || null : null,
            }));
        }
    }, [episodeId, state.storyText, setError]);

    /**
     * Splits the story into scenes based on current context
     * Updates the scenes state on success, also saves storySummary if generated
     */
    const splitScenes = useCallback(async () => {
        setState((prev) => ({ ...prev, isSplittingScenes: true, error: null, errorCode: null }));
        try {
            const result = await wizardApi.splitScenesWithScript(
                episodeId,
                state.storyText,
                state.characters.length > 0 ? state.characters : undefined
            );
            setState((prev) => ({
                ...prev,
                scenes: result.scenes,
                storySummary: result.storySummary,
                isSplittingScenes: false,
            }));
        } catch (error) {
            setState((prev) => ({
                ...prev,
                isSplittingScenes: false,
                error: error instanceof wizardApi.WizardApiError ? error.message : "场景拆分失败",
                errorCode: error instanceof wizardApi.WizardApiError ? error.code || null : null,
            }));
        }
    }, [episodeId, state.storyText, state.characters]);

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
                storySummary: state.storySummary, // Use generated storySummary if available
                characters: state.characters,
                scenes: scenesToGenerate,
            });

            setState((prev) => ({ ...prev, isGeneratingPanels: false }));
            return success;
        } catch (error) {
            setState((prev) => ({
                ...prev,
                isGeneratingPanels: false,
                error: error instanceof wizardApi.WizardApiError ? error.message : "分镜生成失败",
                errorCode: error instanceof wizardApi.WizardApiError ? error.code || null : null,
            }));
            return false;
        }
    }, [episodeId, state.storyText, state.storySummary, state.characters, state.scenes]);

    return {
        ...state,
        setStoryText,
        setCharacters,
        setLocations,
        setItems,
        setCharacterHints,
        setScenes,
        setError,
        goToStep,
        nextStep,
        prevStep,
        analyzeResources,
        splitScenes,
        generatePanels,
    };
}

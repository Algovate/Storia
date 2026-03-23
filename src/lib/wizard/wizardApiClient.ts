import type { AnalyzedCharacter, AnalyzedScene, AnalyzedLocation, AnalyzedItem } from "@/lib/ai/story/types";

/**
 * Request payload for analyzing resources (characters, locations, items) from story text
 */
export interface AnalyzeResourcesRequest {
    storyText: string;
    characterHints?: string[];
}

/**
 * Response from resource analysis API
 */
export interface AnalyzeResourcesResponse {
    characters: AnalyzedCharacter[];
    locations: AnalyzedLocation[];
    items: AnalyzedItem[];
}

/**
 * Request payload for analyzing characters from story text
 */
export interface AnalyzeCharactersRequest {
    storyText: string;
    characterHints?: string[];
}

/**
 * Response from character analysis API
 */
export interface AnalyzeCharactersResponse {
    characters: AnalyzedCharacter[];
}

/**
 * Request payload for splitting story into scenes
 */
export interface SplitScenesRequest {
    storyText: string;
    characters?: AnalyzedCharacter[];
}

/**
 * Response from scene splitting API
 */
export interface SplitScenesResponse {
    scenes: AnalyzedScene[];
    storySummary?: string; // Story summary/outline (not a full script) - used as context for panel generation
}

/**
 * Request payload for generating panels from scenes
 */
export interface GeneratePanelsRequest {
    storyText: string;
    storySummary?: string; // Optional story summary (generated from scene splitting) - used as context reference
    characters: AnalyzedCharacter[];
    scenes: AnalyzedScene[];
    selectedIndices?: number[]; // Indices of scenes to generate panels for (optional)
}

/**
 * Response from panel generation API
 */
export interface GeneratePanelsResponse {
    success: boolean;
    story?: Record<string, unknown>;
    sceneCount?: number;
    panelCount?: number;
    message?: string;
    taskId?: string; // Optional for backward compatibility if needed, but we're moving away from it
}

/**
 * Base class for wizard API errors
 */
export class WizardApiError extends Error {
    constructor(
        message: string,
        public readonly operation: string,
        public readonly statusCode?: number,
        public readonly code?: string
    ) {
        super(message);
        this.name = "WizardApiError";
    }
}

/**
 * Analyzes resources (characters, locations, items) from story text
 * 
 * @param episodeId - The episode ID
 * @param storyText - The story text to analyze
 * @returns Promise resolving to analyzed resources
 * @throws {WizardApiError} If the API request fails
 */
export async function analyzeResources(
    episodeId: string,
    storyText: string,
    characterHints?: string[]
): Promise<AnalyzeResourcesResponse> {
    try {
        const response = await fetch(`/api/episodes/${episodeId}/wizard/analyze-resources`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ storyText, characterHints } satisfies AnalyzeResourcesRequest),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({ error: "资源分析失败" }));
            throw new WizardApiError(
                error.error || "资源分析失败",
                "analyze-resources",
                response.status
            );
        }

        const data: AnalyzeResourcesResponse = await response.json();
        return {
            characters: data.characters || [],
            locations: data.locations || [],
            items: data.items || [],
        };
    } catch (error) {
        if (error instanceof WizardApiError) {
            throw error;
        }
        throw new WizardApiError(
            (error as Error).message || "资源分析失败",
            "analyze-resources"
        );
    }
}

/**
 * Analyzes characters from story text
 * 
 * @param episodeId - The episode ID
 * @param storyText - The story text to analyze
 * @returns Promise resolving to analyzed characters
 * @throws {WizardApiError} If the API request fails
 */
export async function analyzeCharacters(
    episodeId: string,
    storyText: string,
    characterHints?: string[]
): Promise<AnalyzedCharacter[]> {
    try {
        const response = await fetch(`/api/episodes/${episodeId}/wizard/analyze-characters`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ storyText, characterHints } satisfies AnalyzeCharactersRequest),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({ error: "角色分析失败" }));
            throw new WizardApiError(
                error.error || "角色分析失败",
                "analyze-characters",
                response.status
            );
        }

        const data: AnalyzeCharactersResponse = await response.json();
        return data.characters || [];
    } catch (error) {
        if (error instanceof WizardApiError) {
            throw error;
        }
        throw new WizardApiError(
            (error as Error).message || "角色分析失败",
            "analyze-characters"
        );
    }
}

/**
 * Splits story into scenes (now also generates storySummary)
 * 
 * @param episodeId - The episode ID
 * @param storyText - The story text to split
 * @param characters - Optional analyzed characters for context
 * @returns Promise resolving to split scenes (storySummary is included in response but not returned for backward compatibility)
 * @throws {WizardApiError} If the API request fails
 */
export async function splitScenes(
    episodeId: string,
    storyText: string,
    characters?: AnalyzedCharacter[]
): Promise<AnalyzedScene[]> {
    const result = await splitScenesWithScript(episodeId, storyText, characters);
    return result.scenes;
}

/**
 * Splits story into scenes and returns both scenes and storySummary
 * 
 * @param episodeId - The episode ID
 * @param storyText - The story text to split
 * @param characters - Optional analyzed characters for context
 * @returns Promise resolving to split scenes and optional storySummary
 * @throws {WizardApiError} If the API request fails
 */
export async function splitScenesWithScript(
    episodeId: string,
    storyText: string,
    characters?: AnalyzedCharacter[]
): Promise<{ scenes: AnalyzedScene[]; storySummary?: string }> {
    try {
        const response = await fetch(`/api/episodes/${episodeId}/wizard/split-scenes`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                storyText,
                characters,
            } satisfies SplitScenesRequest),
        });

        if (!response.ok) {
            // Special handling for 504 Gateway Timeout (Nginx/Vercel timeout)
            if (response.status === 504) {
                throw new WizardApiError(
                    "脚本解析耗时较长，请稍候...",
                    "split-scenes",
                    504,
                    "TIMEOUT"
                );
            }

            const error = await response.json().catch(() => ({ error: "场景拆分失败" }));
            throw new WizardApiError(
                error.error || "场景拆分失败",
                "split-scenes",
                response.status
            );
        }

        const data: SplitScenesResponse = await response.json();
        return {
            scenes: data.scenes || [],
            storySummary: data.storySummary,
        };
    } catch (error) {
        if (error instanceof WizardApiError) {
            throw error;
        }
        throw new WizardApiError(
            (error as Error).message || "场景拆分失败",
            "split-scenes"
        );
    }
}

/**
 * Generates panels from scenes (synchronous parse & save)
 * 
 * @param episodeId - The episode ID
 * @param payload - The full generation payload
 * @returns Promise resolving to boolean success status
 * @throws {WizardApiError} If the API request fails
 */
export async function generatePanels(
    episodeId: string,
    payload: GeneratePanelsRequest
): Promise<boolean> {
    try {
        const response = await fetch(`/api/episodes/${episodeId}/wizard/generate-panels`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({ error: "分镜生成失败" }));
            throw new WizardApiError(
                error.error || "分镜生成失败",
                "generate-panels",
                response.status
            );
        }

        const data: GeneratePanelsResponse = await response.json();
        return data.success === true;
    } catch (error) {
        if (error instanceof WizardApiError) {
            throw error;
        }
        throw new WizardApiError(
            (error as Error).message || "分镜生成失败",
            "generate-panels"
        );
    }
}

import type { AnalyzedCharacter, AnalyzedScene } from "@/lib/ai/story/types";
import type { ScriptBeat } from "@/types/script";

/**
 * Request payload for analyzing characters from story text
 */
export interface AnalyzeCharactersRequest {
    storyText: string;
}

/**
 * Response from character analysis API
 */
export interface AnalyzeCharactersResponse {
    characters: AnalyzedCharacter[];
}

/**
 * Request payload for generating story beats
 */
export interface GenerateBeatsRequest {
    storyText: string;
    characters?: AnalyzedCharacter[];
}

/**
 * Response from beat generation API
 */
export interface GenerateBeatsResponse {
    beats: ScriptBeat[];
}

/**
 * Request payload for splitting story into scenes
 */
export interface SplitScenesRequest {
    storyText: string;
    characters?: AnalyzedCharacter[];
    beats?: ScriptBeat[];
}

/**
 * Response from scene splitting API
 */
export interface SplitScenesResponse {
    scenes: AnalyzedScene[];
}

/**
 * Request payload for generating panels from scenes
 */
export interface GeneratePanelsRequest {
    storyText: string;
    characters: AnalyzedCharacter[];
    beats: ScriptBeat[];
    scenes: AnalyzedScene[];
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
        public readonly statusCode?: number
    ) {
        super(message);
        this.name = "WizardApiError";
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
    storyText: string
): Promise<AnalyzedCharacter[]> {
    try {
        const response = await fetch(`/api/episodes/${episodeId}/wizard/analyze-characters`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ storyText } satisfies AnalyzeCharactersRequest),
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
 * Generates story beats from text
 * 
 * @param episodeId - The episode ID
 * @param storyText - The story text to generate beats from
 * @param characters - Optional analyzed characters for context
 * @returns Promise resolving to generated beats
 * @throws {WizardApiError} If the API request fails
 */
export async function generateBeats(
    episodeId: string,
    storyText: string,
    characters?: AnalyzedCharacter[]
): Promise<ScriptBeat[]> {
    try {
        const response = await fetch(`/api/episodes/${episodeId}/wizard/generate-beats`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                storyText,
                characters,
            } satisfies GenerateBeatsRequest),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({ error: "节拍生成失败" }));
            throw new WizardApiError(
                error.error || "节拍生成失败",
                "generate-beats",
                response.status
            );
        }

        const data: GenerateBeatsResponse = await response.json();
        return data.beats || [];
    } catch (error) {
        if (error instanceof WizardApiError) {
            throw error;
        }
        throw new WizardApiError(
            (error as Error).message || "节拍生成失败",
            "generate-beats"
        );
    }
}

/**
 * Splits story into scenes
 * 
 * @param episodeId - The episode ID
 * @param storyText - The story text to split
 * @param characters - Optional analyzed characters for context
 * @param beats - Optional story beats for context
 * @returns Promise resolving to split scenes
 * @throws {WizardApiError} If the API request fails
 */
export async function splitScenes(
    episodeId: string,
    storyText: string,
    characters?: AnalyzedCharacter[],
    beats?: ScriptBeat[]
): Promise<AnalyzedScene[]> {
    try {
        const response = await fetch(`/api/episodes/${episodeId}/wizard/split-scenes`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                storyText,
                characters,
                beats,
            } satisfies SplitScenesRequest),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({ error: "场景拆分失败" }));
            throw new WizardApiError(
                error.error || "场景拆分失败",
                "split-scenes",
                response.status
            );
        }

        const data: SplitScenesResponse = await response.json();
        return data.scenes || [];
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

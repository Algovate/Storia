import type { Character, Scene } from "@/types/episode";
import type { ScriptResult } from "@/types/script";

export interface AsyncTask {
    id: string;
    episodeId: string;
    type: string;
    status: "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED" | "CANCELLED";
    model: string | null;
    progress: number | null;
    error: string | null;
    resultUrl: string | null;
    metadata?: Record<string, unknown> | string | null;
    createdAt: string;
    updatedAt: string;
    panel?: {
        id: string;
        order: number;
        action: string;
    } | null;
}

export interface TaskStats {
    total: number;
    pending: number;
    running: number;
    succeeded: number;
    failed: number;
}

export interface StoryParsingResult {
    story?: {
        scenes?: Scene[];
    };
    characters?: Character[];
    sceneCount: number;
    panelCount: number;
    newCharacters?: { id: string; name: string; description?: string | null }[];
    newScenes?: { id: string; name: string; setting?: string | null }[];
    newItems?: { id: string; name: string; description?: string | null; category?: string | null }[];
    script?: ScriptResult;
    message?: string;
}

export interface StoryParsingTaskMetadata {
    result?: StoryParsingResult;
    metrics?: Record<string, unknown>;
}

export interface StoryGenerationTaskMetadata {
    result?: string;
}

export type StoryTaskResult = StoryParsingResult | string;

export type StoryTaskMetadata = StoryParsingTaskMetadata | StoryGenerationTaskMetadata;

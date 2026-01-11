import { logDirectorAudit } from "./directorAudit";

/**
 * Type-safe metadata interfaces for each director type
 */
export interface ImageAuditMetadata {
    model?: string;
    imageUrl?: string;
    [key: string]: unknown;
}

export interface VideoAuditMetadata {
    model?: string;
    confidence?: number;
    reasoning?: string;
    [key: string]: unknown;
}

export interface AudioAuditMetadata {
    model?: string;
    method?: string;
    confidence?: number;
    [key: string]: unknown;
}

export interface VoiceAuditMetadata {
    model?: string;
    confidence?: number;
    reasoning?: string;
    [key: string]: unknown;
}

export interface StoryAuditMetadata {
    model?: string;
    detailLevel?: string;
    enhanced?: boolean;
    [key: string]: unknown;
}

/**
 * Helper function to log audit with auto-calculated duration from startTime
 */
function logWithDuration<T extends Record<string, unknown>>(
    type: string,
    action: string,
    episodeId: string,
    startTime: number,
    input: unknown,
    output: unknown,
    metadata: T,
    panelId?: string
) {
    const durationMs = Math.round(performance.now() - startTime);

    logDirectorAudit({
        episodeId,
        panelId,
        type,
        action,
        input: input as string | object | undefined,
        output: output as string | object | undefined,
        metadata: {
            ...metadata,
            durationMs
        }
    });
}

/**
 * Image director audit helpers
 */
export const imageAudit = {
    log: (
        action: string,
        episodeId: string,
        startTime: number,
        input: unknown,
        output: unknown,
        metadata: ImageAuditMetadata = {},
        panelId?: string
    ) => {
        logWithDuration("image_director", action, episodeId, startTime, input, output, metadata, panelId);
    }
};

/**
 * Video director audit helpers
 */
export const videoAudit = {
    log: (
        action: string,
        episodeId: string,
        startTime: number,
        input: unknown,
        output: unknown,
        metadata: VideoAuditMetadata = {},
        panelId?: string
    ) => {
        logWithDuration("video_director", action, episodeId, startTime, input, output, metadata, panelId);
    }
};

/**
 * Audio director audit helpers
 */
export const audioAudit = {
    log: (
        action: string,
        episodeId: string,
        startTime: number,
        input: unknown,
        output: unknown,
        metadata: AudioAuditMetadata = {},
        panelId?: string
    ) => {
        logWithDuration("audio_director", action, episodeId, startTime, input, output, metadata, panelId);
    }
};

/**
 * Voice director audit helpers
 */
export const voiceAudit = {
    log: (
        action: string,
        episodeId: string,
        startTime: number,
        input: unknown,
        output: unknown,
        metadata: VoiceAuditMetadata = {},
        panelId?: string
    ) => {
        logWithDuration("voice_director", action, episodeId, startTime, input, output, metadata, panelId);
    }
};

/**
 * Story director audit helpers
 */
export const storyAudit = {
    log: (
        action: string,
        episodeId: string,
        startTime: number,
        input: unknown,
        output: unknown,
        metadata: StoryAuditMetadata = {},
        panelId?: string
    ) => {
        logWithDuration("story_director", action, episodeId, startTime, input, output, metadata, panelId);
    }
};

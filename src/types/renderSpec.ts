/**
 * RenderSpec Types - PRD 0.8 Assembly Layer
 *
 * RenderSpec represents assembly instructions for timeline editors.
 * It tells FFmpeg/CapCut "how to assemble" the final output.
 */

// =============================================================================
// Track Types
// =============================================================================

/**
 * Track type in timeline
 */
export type TrackType = 'video' | 'audio_voice' | 'audio_sfx' | 'audio_bgm' | 'subtitle';

/**
 * Transition effect between clips
 */
export type TransitionType = 'cut' | 'fade' | 'dissolve' | 'wipe' | 'crossfade';

// =============================================================================
// Clip Definitions
// =============================================================================

/**
 * Base clip properties
 */
export interface BaseClip {
    id: string;
    /** Asset file path or URL */
    asset: string;
    /** Start time in timeline (seconds) */
    start: number;
    /** Duration in seconds */
    duration: number;
}

/**
 * Video clip with transitions
 */
export interface VideoClip extends BaseClip {
    /** Transition effect when exiting this clip */
    transitionOut?: TransitionType;
    /** Transition duration in seconds */
    transitionDuration?: number;
    /** Original panel ID for reference */
    panelId?: string;
}

/**
 * Audio clip with volume control
 */
export interface AudioClip extends BaseClip {
    /** Volume level 0.0 - 1.0 */
    volume?: number;
    /** Fade in duration (seconds) */
    fadeIn?: number;
    /** Fade out duration (seconds) */
    fadeOut?: number;
}

/**
 * Subtitle item
 */
export interface SubtitleItem {
    /** Subtitle text */
    text: string;
    /** Start time (seconds) */
    start: number;
    /** End time (seconds) */
    end: number;
    /** Speaker/character name */
    speaker?: string;
    /** Style preset */
    style?: 'default' | 'narration' | 'emphasis';
}

// =============================================================================
// Track Definitions
// =============================================================================

/**
 * Video track
 */
export interface VideoTrack {
    type: 'video';
    clips: VideoClip[];
}

/**
 * Audio voice track (dialogue/narration)
 */
export interface AudioVoiceTrack {
    type: 'audio_voice';
    clips: AudioClip[];
}

/**
 * Audio SFX track
 */
export interface AudioSFXTrack {
    type: 'audio_sfx';
    clips: AudioClip[];
}

/**
 * Audio BGM track
 */
export interface AudioBGMTrack {
    type: 'audio_bgm';
    clips: AudioClip[];
    /** Auto-ducking when voice is present */
    autoDuck?: {
        enabled: boolean;
        reduction: number; // 0.0 - 1.0
    };
}

/**
 * Subtitle track
 */
export interface SubtitleTrack {
    type: 'subtitle';
    items: SubtitleItem[];
}

/**
 * Union type for all tracks
 */
export type Track = VideoTrack | AudioVoiceTrack | AudioSFXTrack | AudioBGMTrack | SubtitleTrack;

// =============================================================================
// RenderSpec Definition
// =============================================================================

/**
 * RenderSpec - Assembly Layer specification
 */
export interface RenderSpec {
    /** Version for compatibility */
    version: '1.0';
    /** Episode identifier */
    episodeId: string;
    /** Episode name */
    episodeName: string;
    /** Total duration in seconds */
    totalDuration: number;
    /** Output settings */
    output?: {
        width?: number;
        height?: number;
        fps?: number;
        format?: 'mp4' | 'webm' | 'mov';
    };
    /** Timeline with tracks */
    timeline: {
        tracks: Track[];
    };
    /** Metadata */
    metadata?: {
        createdAt: string;
        panelCount: number;
        hasAudio: boolean;
        hasBGM: boolean;
    };
}

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Create an empty RenderSpec
 */
export function createEmptyRenderSpec(episodeId: string, episodeName: string): RenderSpec {
    return {
        version: '1.0',
        episodeId,
        episodeName,
        totalDuration: 0,
        timeline: {
            tracks: [
                { type: 'video', clips: [] },
                { type: 'audio_voice', clips: [] },
                { type: 'audio_sfx', clips: [] },
                { type: 'audio_bgm', clips: [] },
                { type: 'subtitle', items: [] },
            ],
        },
    };
}

/**
 * Get a specific track type from RenderSpec
 */
export function getTrack<T extends Track>(spec: RenderSpec, type: T['type']): T | undefined {
    return spec.timeline.tracks.find((t) => t.type === type) as T | undefined;
}

/**
 * Add a video clip to RenderSpec
 */
export function addVideoClip(spec: RenderSpec, clip: VideoClip): void {
    const track = getTrack<VideoTrack>(spec, 'video');
    if (track) {
        track.clips.push(clip);
        spec.totalDuration = Math.max(spec.totalDuration, clip.start + clip.duration);
    }
}

/**
 * Add a subtitle item to RenderSpec
 */
export function addSubtitleItem(spec: RenderSpec, item: SubtitleItem): void {
    const track = getTrack<SubtitleTrack>(spec, 'subtitle');
    if (track) {
        track.items.push(item);
    }
}

/**
 * Audio Timeline Types
 * Defines data structures for the audio mixing pipeline
 */

export interface AudioTimeline {
    projectId: string;
    totalDuration: number;
    entries: AudioTimelineEntry[];
    masterVolume: number;
}

export interface AudioTimelineEntry {
    panelId: string;
    panelOrder: number;
    startTime: number;      // Start time in overall timeline (seconds)
    duration: number;       // Panel video duration (seconds)
    voice?: VoiceTrackInfo;
    bgm?: BgmTrackInfo;
    sfx?: SfxTrackInfo[];
}

export interface VoiceTrackInfo {
    url: string;            // Path to voice audio file
    offsetMs: number;       // Delay from panel start (ms)
    durationMs?: number;    // Optional: actual audio duration
}

export interface BgmTrackInfo {
    trackId: string;
    action: 'start' | 'continue' | 'stop';
    volume: number;
    fadeInMs?: number;
    fadeOutMs?: number;
}

export interface SfxTrackInfo {
    trackId: string;
    triggerMs: number;      // Offset from panel start (ms)
    volume: number;
}

/**
 * Audio mixing configuration
 */
export interface AudioMixConfig {
    voiceVolume: number;        // Default: 1.0
    bgmVolume: number;          // Default: 0.3
    bgmDuckingVolume: number;   // Volume when voice is playing: 0.15
    sfxVolume: number;          // Default: 0.7
    fadeDefaultMs: number;      // Default fade duration: 500ms
}

export const DEFAULT_AUDIO_MIX_CONFIG: AudioMixConfig = {
    voiceVolume: 1.0,
    bgmVolume: 0.3,
    bgmDuckingVolume: 0.15,
    sfxVolume: 0.7,
    fadeDefaultMs: 500,
};

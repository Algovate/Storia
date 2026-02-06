/**
 * Track Factory
 * Centralized factory functions for creating SpeechTrack objects
 */

import { uuidv4 } from '@/lib/utils/uuid';
import type { SpeechTrack, VoiceConfig } from '@/types/episode';

export interface CreateSpeechTrackOptions {
    panelId: string;
    type: 'narration' | 'dialogue';
    speakerName: string;
    text: string;
    voiceConfig: VoiceConfig;
    characterId?: string;
    emotion?: string;
    startTime: number;
    duration: number;
}

/**
 * Creates a new SpeechTrack with consistent defaults
 */
export function createSpeechTrack(options: CreateSpeechTrackOptions): SpeechTrack {
    return {
        id: uuidv4(),
        type: options.type,
        speakerName: options.speakerName,
        characterId: options.characterId,
        text: options.text,
        voiceConfig: options.voiceConfig,
        emotion: options.emotion,
        startPanelId: options.panelId,
        startTime: options.startTime,
        duration: options.duration,
        status: 'pending'
    };
}

/**
 * Maps orchestration tracks to speech tracks with panel binding
 */
export function bindTracksToPanel<T extends Omit<SpeechTrack, 'startPanelId'>>(
    tracks: T[],
    panelId: string
): SpeechTrack[] {
    return tracks.map(track => ({
        ...track,
        startPanelId: panelId
    })) as SpeechTrack[];
}

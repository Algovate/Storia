import type { VoiceConfig } from "./episode";

export type AudioDirectorAnchorType = "start" | "turn" | "climax";

export interface AudioDirectorAnchor {
    panelId: string;
    type: AudioDirectorAnchorType;
}

export interface AudioDirectorSegment {
    segmentId: string;
    startPanelId: string;
    endPanelId: string;
    mood: string;
    energy: number;
    bpmRange: [number, number];
    transitionHint?: "rising" | "falling" | "steady";
    climaxPanelId?: string;
}

/**
 * Represents a distinct speech track (narration or dialogue)
 * that produces audio, potentially spanning multiple panels.
 */
export interface SpeechTrack {
    id: string;               // Unique ID (UUID)
    type: 'dialogue' | 'narration';
    speakerName: string;      // Display name (e.g. "Alice", "Narrator")
    characterId?: string;     // Link to Character (if dialogue)

    // Content
    text: string;

    // Voice Settings (Snapshotted for independent regeneration)
    voiceConfig: VoiceConfig;
    emotion?: string;

    // Timeline Positions (Shot-relative Logic)
    startPanelId: string;     // The shot where this audio starts
    endPanelId?: string;      // The shot where it ends (inclusive) - for planning pacer

    // Timeline (Seconds relative to Episode or Panel?)
    // In AudioDirector logic, we usually prefer global or relative-to-start-panel
    startTime?: number;       // Relative to start panel start time (usually 0 unless delayed)
    duration?: number;        // Estimated or actual duration

    // Media
    audioUrl?: string;        // The individual file URL
    status: 'pending' | 'generating' | 'success' | 'failed';
}

export interface AudioDirectorGlobalConfig {
    style?: string;
    ducking?: {
        enabled: boolean;
        amount: number;
    };
}

export interface AudioDirectorPlan {
    version: "1.0";
    segments: AudioDirectorSegment[];
    anchors?: AudioDirectorAnchor[];
    global?: AudioDirectorGlobalConfig;

    // New: Speech Tracks (Narration/Dialogue)
    speechTracks?: SpeechTrack[];
}

import type { VoiceConfig } from "./episode";

export type SpeechTrackType = "dialogue" | "narration";

export interface SpeechTrack {
    id: string;
    type: SpeechTrackType;
    text: string;
    startPanelId: string;
    endPanelId?: string;
    characterId?: string;
    speakerName?: string;
    voiceConfig?: VoiceConfig;
    audioUrl?: string;
    emotion?: string;
    startTime: number;
    duration: number;
    status?: "pending" | "generating" | "success" | "failed";
    createdAt?: Date;
}

export interface AudioDirectorPlan {
    speechTracks: SpeechTrack[];
}

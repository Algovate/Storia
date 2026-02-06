export interface SegmentMeta {
    segmentId: string;
    startPanelId: string;
    endPanelId: string;
    mood: string;
    targetDuration?: number;
    energy: number;
    bpmRange: [number, number];
    instrumentation?: string[];
    description?: string;
    // Computed fields
    startIndex: number;
    endIndex: number;
    length: number;
    startTime: number;
    endTime: number;
}

export interface SpeechSegmentMeta {
    id: string;
    type: 'dialogue' | 'narration';
    text: string;
    speakerName: string;
    startPanelId: string;
    endPanelId?: string;
    status: 'pending' | 'generating' | 'success' | 'failed';
    audioUrl?: string;

    // Computed fields
    startIndex: number;
    endIndex: number;
    startTime: number;
    endTime: number;
    duration: number;
}

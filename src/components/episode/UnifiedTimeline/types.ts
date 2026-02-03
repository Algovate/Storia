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

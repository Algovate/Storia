export interface PanelKeyframe {
    id: string;
    timeRatio: number; // 0-1 within panel duration
    timeSec?: number;  // Optional absolute seconds in panel
    imageUrl: string;
    label?: string;
    action?: string; // Specific prompt for this keyframe
    note?: string;
}

export interface EndFrameEnrichment {
    /** Enhanced action description */
    reasoning?: string;
    /** Scene composition layers */
    staging?: {
        foreground?: string;
        midground?: string;
        background?: string;
    };
    /** Lighting/time-of-day hints for keyframe positioning */
    lighting?: {
        time?: string;
        tone?: string;
        key?: string;
        fill?: string;
        rim?: string;
    };
    /** Action semantic information */
    actionSemantic?: {
        intensity: string;
        category: string;
        phase: string;
    };
}

export interface KeyframeGenerationContext {
    timeRatio: number;
    timeSec?: number;
}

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
}

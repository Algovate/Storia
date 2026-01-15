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

/**
 * Shot Timeline规划结果
 */
export interface ShotTimelinePlan {
    phaseCount: number;
    phases: ShotTimelinePhase[];
    reasoning?: string;
}

/**
 * Shot Timeline Phase（时间段）
 * 代表一个完整的时间段，包含该时间段内的完整视觉描述
 */
export interface ShotTimelinePhase {
    startTime: number;      // 开始时间（秒）
    endTime: number;        // 结束时间（秒）
    label: string;          // Phase标题（格式：Phase N 或 Phase N - 描述性名称，如"Phase 1 - Opening"）
    sceneDescription: string; // 画面描述（场景、角色状态、环境等视觉元素）
    action: string;         // 详细动作描述（该时间段内的具体动作和表演）
    dialogue?: string | null; // 对白（该时间段内的角色对白，格式：'角色名：台词'）
    narration?: string | null; // 旁白（该时间段内的旁白文本）
    description: string;    // 综合视觉描述（包含action/camera/lighting/vfx，可由sceneDescription和action组合生成）
    cameraInfo: string;    // 镜头技术参数
    purpose: string;        // 该Phase的目的说明
}

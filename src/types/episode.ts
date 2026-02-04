import { EpisodeStatus, PanelStatus } from "@prisma/client";
import type { RepresentationType } from "@/lib/style/profiles";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";
import type { PanelKeyframe } from "@/types/keyframes";

/**
 * Episode/Series-level sanitization configuration
 */
export interface EpisodeSanitizationConfig {
    /** 是否启用延迟 sanitize（true = 只在错误时 sanitize，false = 预先 sanitize） */
    enableLazySanitize?: boolean;
    /** 覆盖全局最小长度阈值 */
    minLength?: number;
    /** 覆盖全局启用状态 */
    enabled?: boolean;
    /** 覆盖白名单启用状态 */
    whitelistEnabled?: boolean;
}

export interface SeriesSanitizationConfig {
    /** 是否启用延迟 sanitize（true = 只在错误时 sanitize，false = 预先 sanitize） */
    enableLazySanitize?: boolean;
    /** 覆盖全局最小长度阈值 */
    minLength?: number;
    /** 覆盖全局启用状态 */
    enabled?: boolean;
    /** 覆盖白名单启用状态 */
    whitelistEnabled?: boolean;
}

// BGM Track Specification
export interface BgmTrackSpec {
    // - 'episode': Use episode-level BGM (default when episode has bgmConfig)
    // - 'override': Use panel-specific BGM
    // - 'silence': No BGM for this panel
    // - 'fade': Fade out episode BGM during this panel
    // - 'start'/'stop'/'continue': Legacy panel-level control
    action: 'start' | 'stop' | 'continue' | 'episode' | 'override' | 'silence' | 'fade';
    trackId?: string; // ID from library
    volume?: number;  // 0.0 to 1.0 (default 1.0)
    fadeDuration?: number; // seconds (default 1.0)
}

export interface Episode {
    id: string;
    seriesId?: string | null;
    series?: Series | null;
    episodeNumber?: number | null;
    name: string;
    description: string | null;
    status: EpisodeStatus;
    thumbnailUrl?: string | null;
    thumbnailData?: Uint8Array | null;
    representationType: RepresentationType;
    stylePreset?: string | null;
    styleDetail?: string | null;
    aspectRatio?: string; // Aspect ratio for all panels (default "16:9")
    videoResolution?: string | null; // Video resolution override (inherits from Series if null)
    videoModel?: string; // Video generation model (default "seedance-1-5-pro")
    ttsModel?: string; // TTS engine: "volcengine" | "gemini" (default "volcengine")
    narratorVoiceConfig?: VoiceConfig | null; // Episode-level narrator voice configuration
    narrationPreference?: "auto" | "low" | "none";
    imageGenModel?: string; // Image generation model: "gemini" | "doubao"
    imageEditModel?: string; // Image edit model: "doubao-seededit-3-0-i2i"
    consistencyProfile?: string | null; // JSON string
    skipConsistencyCheck?: boolean; // Episode-level quality check toggle (true = skip)
    autoExpandAction?: boolean; // Auto-expand short action text before image generation
    fullMovieUrl?: string | null; // Pre-generated full movie
    bgmConfig?: EpisodeBGMConfig | null; // Episode-level BGM configuration
    audioDirectorPlan?: AudioDirectorPlan | null; // Episode-level audio director plan
    audioDirectorAutoGenerateBgm?: boolean; // Auto-generate BGM after audio director analysis
    videoGenerationConfig?: EpisodeVideoGenerationConfig | null; // Episode-level video settings
    targetDuration?: number | null; // Target video duration in seconds
    sandiaoMode?: boolean; // Long-strip comedy format (9-12 panels)
    sanitizationConfig?: EpisodeSanitizationConfig | null; // Episode-level sanitization settings
    productionStrategy?: string | null; // Production strategy (e.g., "cost-saving")
    referenceStrategy?: string | null; // Reference image strategy (e.g., "SINGLE_FRAME", "SMART_GRID")
    prependBlackFrame?: boolean; // Prepend black frame (C00) in timeline grids for Sora compatibility (default: true)
    styleReferenceImages?: string | null; // JSON: array of image URLs (priority > Series)
    // Global Style Parameters (match Series for standalone episodes)
    colorPalette?: unknown; // JSON: palette/name/hex[]
    lightingStyle?: string | null; // Preferred lighting description
    textureStyle?: string | null; // Texture/finish description
    cinematicStyle?: string | null; // Shooting style: cinematic, documentary, music_video, vlog, surveillance
    soraGenerationStyle?: string | null; // Sora-specific style override
    toneGuideline?: string | null; // Text guideline for tone
    globalNegativePrompt?: string | null; // Negative prompt applied to all panels

    story?: Story | null;
    characters?: Character[];
    locations?: EpisodeLocation[];
    items?: EpisodeItem[];
    panels?: Panel[];
    createdAt: Date;
    updatedAt: Date;
}

export interface Series {
    id: string;
    name: string;
    description?: string | null;
    stylePreset?: string | null;
    styleDetail?: string | null;
    globalNegativePrompt?: string | null;
    colorPalette?: unknown;
    lightingStyle?: string | null;
    textureStyle?: string | null;
    consistencyProfile?: string | null;
    bgmConfig?: unknown;
    narratorVoiceConfig?: VoiceConfig | null;
    ttsModel?: string | null;
    dialogueRules?: unknown;
    propsConfig?: unknown;
    cinematicStyle?: string | null; // Shooting style: cinematic, documentary, music_video, vlog, surveillance
    soraGenerationStyle?: string | null; // Sora-specific style override
    terminology?: unknown;
    toneGuideline?: string | null;
    productionLocks?: unknown;
    qaChecks?: unknown;
    imageResolution?: string | null;
    imageGenModel?: string | null;
    imageEditModel?: string | null;
    highFidelityMode?: boolean | null;
    videoModel?: string | null;
    targetDuration?: number | null;
    aspectRatio?: string | null;
    videoResolution?: string | null; // Default video resolution (e.g., "1280x720")
    representationType?: RepresentationType | null;
    sandiaoMode?: boolean | null;
    productionStrategy?: string | null; // Production strategy (e.g., "cost-saving")
    sanitizationConfig?: SeriesSanitizationConfig | null; // Series-level sanitization settings
    styleReferenceImages?: Array<{ imageUrl: string; thumbnailUrl?: string | null }> | null; // Series-level style reference images
    styleLocks?: string | null; // JSON: StyleLocks configuration for enforcing unified style
    characters?: SeriesCharacter[];
    locations?: SeriesLocation[];
    items?: SeriesItem[];
    episodes?: Episode[];
    _count?: { episodes: number } | null;
    createdAt?: Date | string;
    updatedAt?: Date | string;
}

export interface SeriesCharacter {
    id: string;
    seriesId: string;
    name: string;
    description?: string | null;
    appearance: string;
    clothing: string;
    colors: string;
    personality?: string | null;
    gender?: string | null;
    ageRange?: string | null;
    storyRole?: string | null;
    voiceConfig?: VoiceConfig | null;
    imageUrl?: string | null;
    thumbnailUrl?: string | null;
    isConfirmed?: boolean;
    // Multi-form support
    forms?: SeriesCharacterForm[];
    defaultFormId?: string | null;
    defaultForm?: SeriesCharacterForm | null;
}

// Series Character Form - Multiple visual appearances per series character
export interface SeriesCharacterForm {
    id: string;
    characterId: string;
    name: string;
    description?: string | null;
    appearance: string;
    clothing: string;
    colors: string;
    order: number;
    isDefault: boolean;
    // Reference Images
    threeViewImageUrl: string | null;
    faceSheetImageUrl: string | null;
    itemDesignImageUrl: string | null;
    actionPoseImageUrl: string | null;
    outfitDesignImageUrl: string | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface SeriesLocation {
    id: string;
    seriesId: string;
    name: string;
    description?: string | null;
    setting?: string | null;
    mood?: string | null;
    imageUrl?: string | null;
    thumbnailUrl?: string | null;
    imageData?: Uint8Array | null;
    isConfirmed?: boolean;
    createdAt?: Date | string;
    updatedAt?: Date | string;
}

export interface EpisodeLocation {
    id: string;
    episodeId: string;
    name: string;
    description?: string | null;
    setting?: string | null;
    mood?: string | null;
    imageUrl?: string | null;
    thumbnailUrl?: string | null;
    imageData?: Uint8Array | null;
    isConfirmed?: boolean;
    seriesLocationId?: string | null;
    createdAt?: Date | string;
    updatedAt?: Date | string;
}

export interface SeriesItem {
    id: string;
    seriesId: string;
    name: string;
    description?: string | null;
    category?: string | null;
    imageUrl?: string | null;
    thumbnailUrl?: string | null;
    imageData?: Uint8Array | null;
    isConfirmed?: boolean;
    createdAt?: Date | string;
    updatedAt?: Date | string;
}

export interface EpisodeItem {
    id: string;
    episodeId: string;
    name: string;
    description?: string | null;
    category?: string | null;
    imageUrl?: string | null;
    thumbnailUrl?: string | null;
    imageData?: Uint8Array | null;
    isConfirmed?: boolean;
    createdAt?: Date | string;
    updatedAt?: Date | string;
}

export interface Story {
    id: string;
    episodeId: string;
    rawText: string;
    scenes?: Scene[];
    storySummary?: string | null; // Story summary/outline (not a full script) - used as context for panel generation
}

export interface SceneReferenceImage {
    id: string;
    sceneId: string;
    imageUrl: string;
    thumbnailUrl?: string | null;
    isConfirmed: boolean;
    createdAt: Date;
}

export interface Scene {
    id: string;
    storyId: string;
    order: number;
    name?: string | null;
    description: string;
    mood: string | null;
    // setting removed - location information is now in EpisodeLocation
    episodeLocationId?: string | null;
    episodeLocation?: (EpisodeLocation & { seriesLocation?: SeriesLocation | null }) | null;
    referenceImage?: SceneReferenceImage | null;
    items?: EpisodeItem[];
    evidenceRefs?: string | null;
    evidenceNote?: string | null;
    sceneReason?: string | null;
    panels?: Panel[];
}


export interface VoiceConfig {
    voiceId: string;
    timbre?: 'light' | 'thick'; // 音色（轻/厚）
    speed?: 'slow' | 'normal' | 'fast'; // 语速
    emotionVariation?: boolean; // 是否支持情绪变化
    speechHabits?: string;     // 说话习惯描述（如：喜欢用"嗯"开头）
}

export interface Character {
    id: string;
    episodeId: string;
    name: string;
    description: string | null;
    appearance: string;
    clothing: string;
    colors: string;
    personality: string | null;
    isMain: boolean;
    gender?: string | null;     // "male" | "female" | "other"
    ageRange?: string | null;   // "child" | "teen" | "adult" | "elder"
    storyRole?: string | null;  // Story role/position (e.g., "protagonist", "mentor", "antagonist")
    voiceConfig?: VoiceConfig | null; // JSON parsed VoiceConfig
    seriesCharacterId?: string | null;
    seriesCharacter?: SeriesCharacter | null;
    forms?: CharacterForm[]; // Character forms (multiple visual appearances)
    defaultFormId?: string | null; // Phase 2: Foreign key to default form
    defaultForm?: CharacterForm | null; // Phase 2: Navigation property to default form
    createdAt?: Date;
    updatedAt?: Date;
    lastSyncedAt?: Date | null;
    lastSyncDirection?: string | null;
}

export type InspectableItem =
    | (EpisodeLocation & { type: "episode-location" })
    | (SeriesLocation & { type: "series-location" })
    | (Character & { type: "episode-character" })
    | (SeriesCharacter & { type: "series-character" })
    | (EpisodeItem & { type: "episode-item" })
    | (SeriesItem & { type: "series-item" });


// Character form/variant - supports multiple visual appearances per character
export interface CharacterForm {
    id: string;
    characterId: string;
    name: string; // e.g., "变形前", "变形后", "default", "战斗形态"
    description: string | null;
    appearance: string; // Physical appearance for this form
    clothing: string; // Outfit for this form
    colors: string; // Color palette for this form (JSON)
    order: number; // Display order

    // Reference Images - Direct Storage (One per type)
    threeViewImageUrl: string | null; // 三视图: Full body multi-angle
    faceSheetImageUrl: string | null; // 面部特写: Face close-up
    itemDesignImageUrl: string | null; // 随身物品: Props/weapons
    actionPoseImageUrl: string | null; // 动作参考: Action poses
    outfitDesignImageUrl: string | null; // 服饰细节: Clothing details

    // Legacy relation removed

    createdAt: Date;
    updatedAt: Date;
}

export interface GenerationHistory {
    id: string;
    panelId: string;
    attemptNumber: number;
    generationType?: string | null; // "image" | "video" | "aiVideo"
    imageUrl?: string | null;
    imageData?: Uint8Array | null;
    similarityScore?: number | null;
    videoUrl?: string | null;
    aiVideoUrl?: string | null;
    videoDuration?: number | null;
    videoModel?: string | null;
    status: string; // SUCCESS, FAILED, RETRY
    errorMessage?: string | null;
    prompt?: string | null;
    metadata?: string | null;
    createdAt: Date;
}

// 剧集级 BGM 配置
export interface EpisodeBGMConfig {
    // 状态
    enabled: boolean;                    // 是否启用剧集级 BGM

    // 音乐源
    source: 'library' | 'generated' | 'custom';  // 来源类型
    trackId?: string;                    // 曲目ID（库或生成）
    customUrl?: string;                  // 自定义音频URL

    // 生成参数
    mood?: string;                       // 情绪类型
    style?: string;                      // 音乐风格（从剧集自动推断）
    generationTaskId?: string;           // Suno 生成任务ID

    // 播放配置
    volume: number;                      // 音量 0-1
    fadeInDuration: number;              // 淡入时长（秒）
    fadeOutDuration: number;             // 淡出时长（秒）
    loopEnabled: boolean;                // 是否循环

    // 与对白的平衡
    duckingEnabled: boolean;             // 是否启用 sidechain ducking
    duckingAmount: number;               // ducking 程度 0-1
}

export interface EpisodeVideoGenerationConfig {
    enableModelAudio?: boolean;
    transitionDuration?: number;
    /** 单片段模式：true 表示单个分镜生成连续的单视频片段，false 表示允许分段拼接 */
    singleClipMode?: boolean;
    /** Set to true to prepend a black frame in the generated reference grid (top-left) */
    gridIncludeBlackFrame?: boolean;
}
// Sound Design Types
export interface SoundDesignSpec {
    // 角色音线配置（从 Character 继承，可覆盖）
    voiceLine?: {
        characterId?: string;      // 关联角色ID
        voiceConfig?: VoiceConfig;  // 可覆盖角色的默认配置
        emotionOverride?: string;   // 当前Panel的情绪覆盖
    };

    // 旁白配置
    narration?: {
        voiceConfig?: VoiceConfig;  // 旁白专用声音配置
        emotionOverride?: string;   // 旁白情绪（通常为 null 或 "calm"）
        volume?: number;            // 旁白音量（0-1，用于与BGM平衡）
    };

    // 音效触发点
    soundEffects?: SoundEffectTrigger[];

    // BGM 规划
    bgm?: BGMPlan;

    // Model Audio (Seedance 1.5 Pro)
    enableModelAudio?: boolean;

    // Audio System V2: Multi-Track Speech
    speechTracks?: SpeechTrack[];
    totalDuration?: number; // Estimated or actual total duration
}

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

    // Timeline (Seconds relative to Panel start)
    startTime: number;
    duration?: number;        // Estimate initially, update after generation

    // Media
    audioUrl?: string;        // The individual file URL
    status: 'pending' | 'generating' | 'success' | 'failed';
}

export interface SoundEffectTrigger {
    type: string;              // 音效类型 (e.g., impact, explosion)
    trackId?: string;          // Specific track ID from library
    triggerTime: number;       // 触发时间（秒，相对于Panel开始）
    intensity?: 'low' | 'medium' | 'high';
    volume?: number;           // 0.0 to 1.0
    description?: string;      // 音效描述
}

export interface BGMPlan {
    // Execution fields
    // - 'episode': Use episode-level BGM (default when episode has bgmConfig)
    // - 'override': Use panel-specific BGM
    // - 'silence': No BGM for this panel
    // - 'fade': Fade out episode BGM during this panel
    // - 'start'/'stop'/'continue': Legacy panel-level control
    action?: 'start' | 'stop' | 'continue' | 'episode' | 'override' | 'silence' | 'fade';
    trackId?: string;          // ID from library
    volume?: number;           // 0.0 to 1.0

    // Planning fields
    mood: string;              // 情绪类型（现有 bgmMood）
    stylePrompt?: string;      // 具体的风格提示词 (e.g. "orchestral, cinematic, slow build")
    bpmRange?: [number, number]; // BPM 区间 [min, max]
    entryPoint?: number;       // 进入点（秒，相对于Panel开始）
    climaxPoint?: number;      // 高潮点（秒，相对于Panel开始）
    fadeIn?: boolean;          // 是否淡入
    fadeOut?: boolean;         // 是否淡出

    // 旁白协调（可选）
    narrationAdjustment?: {
        volumeReduction?: number;  // 0-1，旁白期间音量降低比例（默认 0.3）
        fadeOutBeforeNarration?: boolean;  // 旁白前是否淡出（默认 true）
        fadeInAfterNarration?: boolean;    // 旁白后是否淡入（默认 true）
    };
}


export interface Panel {
    id: string;
    episodeId: string;
    sceneId: string | null;
    order: number;
    cameraType: string | null;   // 景别 (PRD 6.2)
    cameraAngle: string | null;  // 机位角度 (PRD 6.2)
    action: string;
    evidenceRefs?: string | null;
    evidenceNote?: string | null;
    shotReason?: string | null;
    charactersOnScreen?: string | null;
    itemsOnScreen?: string | null;
    characterConstraints?: string | null;
    promptConstraints?: string | null;
    emotion: string | null;
    rhythmTag: string | null;  // 节奏标签: slow | normal | fast | dramatic | pause (PRD 6.2)
    dialogue: string | null;
    imageUrl: string | null;
    keyframes?: PanelKeyframe[] | string | null; // JSON: PanelKeyframe[]
    imagePrompt?: string | null;
    status: PanelStatus;
    errorMessage?: string | null; // Error message when generation fails
    // Action Comic Mode fields (optional)
    actionSemantic?: string | null; // JSON string
    fxConfig?: string | null; // JSON string
    sfxConfig?: string | null; // JSON string


    // Audio/Video Generation
    audioUrl?: string | null;
    audioPrompt?: string | null;
    videoUrl?: string | null;
    aiVideoUrl?: string | null;
    narration?: string | null;

    // Video Director Config (AI-assisted)
    videoDuration?: number | null;    // Actual duration of the generated video file
    targetVideoDuration?: number | null; // Target/Desired duration set by user
    durationLocked?: boolean | null;  // Lock duration to prevent AI overrides
    cameraMotion?: string | null;     // zoom_in | zoom_out | pan_left | pan_right | shake | static
    transitionType?: string | null;   // cut | fade | dissolve | wipe
    autoLinkEndFrame?: boolean | null; // 是否自动链接下一个分镜的首帧作为尾帧


    // Sound Design (新增)
    soundDesignSpec?: SoundDesignSpec | null; // JSON: SoundDesignSpec

    // ShotSpec Layer (PRD 0.8 - 生产指令)
    motionPrompt?: string | null;     // AI-derived motion/action description
    negativePrompt?: string | null;   // Negative prompt for video generation
    shotSpecJson?: string | null;     // Full ShotSpec JSON for export/import
    videoModel?: string | null;       // Video model override: seedance-1-5-pro | sora-2 | local-ffmpeg (null = use Episode default)
    imageGenModel?: string | null;    // Image model override: flux-pro-1.1 | gemini | doubao (null = use Episode default)
    shotTimeline?: string | null;     // Formatted Shot Timeline string (Optimized Shot List format for Sora)
    shotTimelinePlanJson?: string | null; // JSON: ShotTimelinePlan object (for displaying Phase list)
    shotTimelineGridImageUrl?: string | null; // URL to the generated timeline grid image (4/6/9-grid)
    shotTimelineUpdatedAt?: Date | string | null; // When Shot Timeline was last generated
    shotTimelineGridUpdatedAt?: Date | string | null; // When Grid Image was last generated

    // Timeline Control (PRD 6.2 - 时间轴精确控制)
    timelineStart?: number | null;    // Panel start time in video timeline (seconds)
    subtitleInTime?: number | null;   // Subtitle fade-in time relative to panel start (seconds)
    subtitleOutTime?: number | null;  // Subtitle fade-out time relative to panel start (seconds)

    // Cinematic Parameters (panel-specific, shot-level control)
    timeOfDay?: string | null;        // golden_hour, blue_hour, noon, night, overcast
    focalLength?: string | null;      // 16mm, 24mm, 35mm, 50mm, 85mm, macro
    depthOfField?: string | null;     // shallow, medium, deep, bokeh
    startFrameDescription?: string | null; // 首帧静态画面描述，用于首帧图生成；拆分时由 AI 输出

    // Generation history
    generations?: GenerationHistory[];

    // Selected generation references
    selectedImageGenerationId?: string | null;
    selectedVideoGenerationId?: string | null;
    selectedAiVideoGenerationId?: string | null;
    selectedImageGeneration?: GenerationHistory | null;
    selectedVideoGeneration?: GenerationHistory | null;
    selectedAiVideoGeneration?: GenerationHistory | null;

    // Items - Multi-item support
    items?: EpisodeItem[];  // Array of associated episode items (many-to-many)


    scene?: Scene | null;
    createdAt?: Date;
    updatedAt?: Date;
}

export interface PanelData {
    id: string;
    order: number;
    imageUrl?: string | null;
    imagePrompt?: string | null;
    audioUrl?: string | null;
    audioPrompt?: string | null;
    videoUrl?: string | null;
    aiVideoUrl?: string | null;
    dialogue?: string | null;
    narration?: string | null;
    videoDuration?: number | null;
    durationLocked?: boolean | null;
    cameraMotion?: string | null;
    transitionType?: string | null;
    soundDesignSpec?: string | null;
    episode?: {
        representationType?: RepresentationType;
        stylePreset?: string | null;
        styleDetail?: string | null;
    };
    scene?: {
        mood?: string;
    };
}

export interface BatchProgress {
    current: number;
    total: number;
    type: string;
    currentPanelOrder: number;
}

export interface AssetUsage {
    characterId?: string;
    characterName?: string;
    sceneId?: string;
    sceneName?: string;
    episodeId: string;
    episodeName: string;
    episodeNumber: number | null;
}

// Episode with counts for dashboard display
export interface EpisodeWithCounts extends Episode {
    panelCount: number;
    characterCount: number;
    sceneCount: number;
}
